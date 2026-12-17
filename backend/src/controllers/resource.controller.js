import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import {
    getAllResourcesService,
    getResourceByIdService,
    getRecommendedResourcesService,
    createResourceService,
    updateResourceService,
    deleteResourceService,
    incrementViewCountService,
    toggleLikeService,
    toggleSaveService,
    getSavedResourcesService,
} from '../services/resource.service.js';

// @desc    Get all resources (paginated, filterable by type, tags, language, severity)
// @route   GET /api/resources
// @access  Any authenticated
export const getAllResources = asyncHandler(async (req, res) => {
    const { type, tags, language, severity, search, sort, limit = 20, offset = 0 } = req.query;

    const result = await getAllResourcesService({
        type, tags, language, severity, search, sort,
        limit: parseInt(limit),
        offset: parseInt(offset),
    });

    res.status(200).json(new ApiResponse(200, result, 'Resources retrieved'));
});

// @desc    Get resource by ID
// @route   GET /api/resources/:resourceId
// @access  Any authenticated
export const getResourceById = asyncHandler(async (req, res) => {
    const resource = await getResourceByIdService(req.params.resourceId, req.user._id);
    res.status(200).json(new ApiResponse(200, resource, 'Resource retrieved'));
});

// @desc    Get recommended resources based on student's PHQ score
// @route   GET /api/resources/recommended
// @access  Student
export const getRecommendedResources = asyncHandler(async (req, res) => {
    const { limit = 10 } = req.query;
    const result = await getRecommendedResourcesService(req.user._id, { limit: parseInt(limit) });
    res.status(200).json(new ApiResponse(200, result, 'Recommended resources'));
});

// @desc    Create a new resource
// @route   POST /api/resources
// @access  Admin
export const createResource = asyncHandler(async (req, res) => {
    const { title, description, type, language, url, thumbnail_url, tags, duration_mins, min_phq_score, max_phq_score, target_severity } = req.body;

    if (!title || !type || !url) {
        throw new ApiError(400, 'title, type, and url are required');
    }

    const resource = await createResourceService(
        { title, description, type, language, url, thumbnail_url, tags, duration_mins, min_phq_score, max_phq_score, target_severity },
        req.user._id
    );

    res.status(201).json(new ApiResponse(201, resource, 'Resource created'));
});

// @desc    Update a resource
// @route   PUT /api/resources/:resourceId
// @access  Admin
export const updateResource = asyncHandler(async (req, res) => {
    const resource = await updateResourceService(req.params.resourceId, req.body);
    res.status(200).json(new ApiResponse(200, resource, 'Resource updated'));
});

// @desc    Delete a resource (soft delete — set is_active = false)
// @route   DELETE /api/resources/:resourceId
// @access  Admin
export const deleteResource = asyncHandler(async (req, res) => {
    const resource = await deleteResourceService(req.params.resourceId);
    res.status(200).json(new ApiResponse(200, resource, 'Resource deleted'));
});

// @desc    Increment view count for a resource
// @route   PATCH /api/resources/:resourceId/view
// @access  Any authenticated
export const incrementViewCount = asyncHandler(async (req, res) => {
    const result = await incrementViewCountService(req.params.resourceId);
    res.status(200).json(new ApiResponse(200, result, 'View count incremented'));
});

// @desc    Toggle like on a resource
// @route   PATCH /api/resources/:resourceId/like
// @access  Any authenticated
export const toggleLike = asyncHandler(async (req, res) => {
    const result = await toggleLikeService(req.params.resourceId, req.user._id);
    res.status(200).json(new ApiResponse(200, result, result.liked ? 'Liked' : 'Unliked'));
});

// @desc    Toggle save/bookmark on a resource
// @route   PATCH /api/resources/:resourceId/save
// @access  Any authenticated
export const toggleSave = asyncHandler(async (req, res) => {
    const result = await toggleSaveService(req.params.resourceId, req.user._id);
    res.status(200).json(new ApiResponse(200, result, result.saved ? 'Saved' : 'Unsaved'));
});

// @desc    Get resources saved/bookmarked by current user
// @route   GET /api/resources/saved
// @access  Any authenticated
export const getSavedResources = asyncHandler(async (req, res) => {
    const { limit = 20, offset = 0 } = req.query;
    const result = await getSavedResourcesService(req.user._id, { limit: parseInt(limit), offset: parseInt(offset) });
    res.status(200).json(new ApiResponse(200, result, 'Saved resources'));
});
