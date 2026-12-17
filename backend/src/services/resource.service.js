import { Resource } from '../models/Resource.js';
import { Student } from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';

// ─── Get All Resources (paginated, filterable) ───

export async function getAllResourcesService({ type, tags, language, severity, search, sort, limit = 20, offset = 0 } = {}) {
    const filter = { is_active: true };

    if (type) filter.type = type;
    if (language) filter.language = language;
    if (tags) {
        const tagArray = Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim());
        filter.tags = { $in: tagArray };
    }
    if (severity) {
        const severityArray = Array.isArray(severity) ? severity : severity.split(',').map(s => s.trim());
        filter.target_severity = { $in: severityArray };
    }
    if (search) {
        filter.$or = [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } },
            { tags: { $regex: search, $options: 'i' } },
        ];
    }

    // Sort options
    let sortObj = { createdAt: -1 }; // default: newest first
    if (sort === 'popular') sortObj = { like_count: -1, view_count: -1 };
    if (sort === 'views') sortObj = { view_count: -1 };
    if (sort === 'oldest') sortObj = { createdAt: 1 };

    const [resources, total] = await Promise.all([
        Resource.find(filter)
            .select('-liked_by -saved_by') // don't send full arrays to list view
            .sort(sortObj)
            .skip(offset)
            .limit(limit)
            .lean(),
        Resource.countDocuments(filter),
    ]);

    return { resources, total, limit, offset };
}


// ─── Get Resource By ID ───

export async function getResourceByIdService(resourceId, userId) {
    const resource = await Resource.findOne({ _id: resourceId, is_active: true }).lean();
    if (!resource) throw new ApiError(404, 'Resource not found');

    // Check if user has liked/saved this resource
    const liked = resource.liked_by?.some(id => id.toString() === userId?.toString()) || false;
    const saved = resource.saved_by?.some(id => id.toString() === userId?.toString()) || false;

    // Remove raw arrays from response
    delete resource.liked_by;
    delete resource.saved_by;

    return { ...resource, user_liked: liked, user_saved: saved };
}


// ─── Get Recommended Resources (Upgraded Scoring System) ───

export async function getRecommendedResourcesService(studentMongoId, { limit = 10 } = {}) {
    // 1. Get student
    const student = await Student.findById(studentMongoId)
        .select('latest_phq_score latest_phq_severity preferred_language')
        .lean();

    const phqScore = student?.latest_phq_score ?? 5;
    const severity = student?.latest_phq_severity || 'minimal';
    const preferredLang = student?.preferred_language || 'en';

    // 2. Fetch candidate resources (broad filter)
    const candidates = await Resource.find({
        is_active: true,
        min_phq_score: { $lte: phqScore },
        max_phq_score: { $gte: phqScore },
    })
        .select('-liked_by -saved_by')
        .lean();

    // 3. Fetch user's interaction history (liked + saved resources)
    const userInteractions = await Resource.find({
        $or: [
            { liked_by: studentMongoId },
            { saved_by: studentMongoId },
        ],
    })
        .select('tags type')
        .lean();

    // Extract preferred tags & types
    const tagFreq = {};
    const typeFreq = {};

    userInteractions.forEach(r => {
        r.tags?.forEach(tag => {
            tagFreq[tag] = (tagFreq[tag] || 0) + 1;
        });
        if (r.type) {
            typeFreq[r.type] = (typeFreq[r.type] || 0) + 1;
        }
    });

    // Normalize helper
    const normalize = (value, max) => (max === 0 ? 0 : value / max);

    const maxLikes = Math.max(...candidates.map(r => r.like_count || 0), 1);
    const maxViews = Math.max(...candidates.map(r => r.view_count || 0), 1);

    // 4. Score each resource
    const scored = candidates.map(resource => {
        let score = 0;

        // ─── 1. PHQ MATCH (40%) ───
        if (
            phqScore >= resource.min_phq_score &&
            phqScore <= resource.max_phq_score
        ) {
            score += 40;
        }

        // ─── 2. SEVERITY MATCH (20%) ───
        if (resource.target_severity?.includes(severity)) {
            score += 20;
        }

        // ─── 3. LANGUAGE MATCH (10%) ───
        if (resource.language === preferredLang) {
            score += 10;
        } else if (resource.language === 'en') {
            score += 5; // fallback
        }

        // ─── 4. USER BEHAVIOR (TAG + TYPE SIMILARITY) (15%) ───
        let tagScore = 0;
        resource.tags?.forEach(tag => {
            if (tagFreq[tag]) tagScore += tagFreq[tag];
        });

        let typeScore = typeFreq[resource.type] || 0;

        score += Math.min(tagScore, 10); // cap
        score += Math.min(typeScore, 5);

        // ─── 5. POPULARITY (10%) ───
        const likeScore = normalize(resource.like_count || 0, maxLikes);
        const viewScore = normalize(resource.view_count || 0, maxViews);

        score += (likeScore * 5) + (viewScore * 5);

        // ─── 6. FRESHNESS (5%) ───
        const daysOld = (Date.now() - new Date(resource.createdAt)) / (1000 * 60 * 60 * 24);
        const freshnessScore = Math.max(0, 1 - daysOld / 30); // decay over 30 days

        score += freshnessScore * 5;

        return { ...resource, score };
    });

    // 5. Sort by score
    scored.sort((a, b) => b.score - a.score);

    // 6. Exploration (diversity) — take top 70% + random 30%
    const topCount = Math.floor(limit * 0.7);
    const topResources = scored.slice(0, topCount);

    const remaining = scored.slice(topCount);
    const shuffled = remaining.sort(() => 0.5 - Math.random());

    const finalResources = [
        ...topResources,
        ...shuffled.slice(0, limit - topCount),
    ];

    console.log(finalResources);
    console.log(phqScore);
    console.log(severity);


    return {
        resources: finalResources,
        student_phq_score: phqScore,
        student_severity: severity,
    };
}

// ─── Create Resource (Admin) ───

export async function createResourceService(data, adminId) {
    const resource = await Resource.create({
        ...data,
        uploaded_by: adminId,
    });

    return resource;
}


// ─── Update Resource (Admin) ───

export async function updateResourceService(resourceId, data) {
    // Prevent changing engagement counts via update
    delete data.view_count;
    delete data.like_count;
    delete data.liked_by;
    delete data.save_count;
    delete data.saved_by;

    const resource = await Resource.findByIdAndUpdate(
        resourceId,
        { $set: data },
        { new: true, runValidators: true }
    ).lean();

    if (!resource) throw new ApiError(404, 'Resource not found');
    return resource;
}


// ─── Delete Resource (Soft Delete — Admin) ───

export async function deleteResourceService(resourceId) {
    const resource = await Resource.findByIdAndUpdate(
        resourceId,
        { $set: { is_active: false } },
        { new: true }
    ).lean();

    if (!resource) throw new ApiError(404, 'Resource not found');
    return resource;
}


// ─── Increment View Count ───

export async function incrementViewCountService(resourceId) {
    const resource = await Resource.findByIdAndUpdate(
        resourceId,
        { $inc: { view_count: 1 } },
        { new: true }
    ).select('view_count').lean();

    if (!resource) throw new ApiError(404, 'Resource not found');
    return resource;
}


// ─── Toggle Like ───

export async function toggleLikeService(resourceId, userId) {
    const resource = await Resource.findById(resourceId);
    if (!resource) throw new ApiError(404, 'Resource not found');

    const alreadyLiked = resource.liked_by.some(id => id.toString() === userId.toString());

    if (alreadyLiked) {
        // Unlike
        resource.liked_by.pull(userId);
        resource.like_count = Math.max(0, resource.like_count - 1);
    } else {
        // Like
        resource.liked_by.addToSet(userId);
        resource.like_count += 1;
    }

    await resource.save();

    return { liked: !alreadyLiked, like_count: resource.like_count };
}


// ─── Toggle Save/Bookmark ───

export async function toggleSaveService(resourceId, userId) {
    const resource = await Resource.findById(resourceId);
    if (!resource) throw new ApiError(404, 'Resource not found');

    const alreadySaved = resource.saved_by.some(id => id.toString() === userId.toString());

    if (alreadySaved) {
        resource.saved_by.pull(userId);
        resource.save_count = Math.max(0, resource.save_count - 1);
    } else {
        resource.saved_by.addToSet(userId);
        resource.save_count += 1;
    }

    await resource.save();

    return { saved: !alreadySaved, save_count: resource.save_count };
}


// ─── Get Saved Resources (for student profile) ───

export async function getSavedResourcesService(userId, { limit = 20, offset = 0 } = {}) {
    const filter = { is_active: true, saved_by: userId };

    const [resources, total] = await Promise.all([
        Resource.find(filter)
            .select('-liked_by -saved_by')
            .sort({ updatedAt: -1 })
            .skip(offset)
            .limit(limit)
            .lean(),
        Resource.countDocuments(filter),
    ]);

    return { resources, total, limit, offset };
}
