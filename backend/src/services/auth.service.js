import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { Student } from '../models/Student.js';
import { Counsellor } from '../models/Counsellor.js';
import { Admin } from '../models/Admin.js';
import { ApiError } from '../utils/ApiError.js';
import {
    generateAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
} from '../utils/jwt.js';

// Model lookup by role — 'peer' resolves to Student (peer is a role, not identity)
const modelMap = { student: Student, peer: Student, counsellor: Counsellor, admin: Admin };

// ─── Token Payload Builder ───
function buildTokenPayload(user, role) {
    const payload = {
        id: user._id,
        role,
        institution_id: user.institution_id,
        language: user?.preferred_language ?? 'en'
    };
    // Students AND peers both carry student_id (peer is a student)
    if (role === 'student' || role === 'peer') {
        payload.student_id = user.student_id;
    }
    return payload;
}

function generateTokens(user, role, language) {
    const payload = buildTokenPayload(user, role);
    return {
        accessToken: generateAccessToken(payload),
        refreshToken: generateRefreshToken(payload),
    };
}

// strip sensitive fields
function sanitizeUser(user) {
    const obj = user.toObject();
    delete obj.password_hash;
    return obj;
}

// ─── Register Student ───
export async function registerStudentService({ name, email, password, phone, roll_number, department, year_of_study, gender, preferred_language, institution_id }) {
    // Check duplicate
    const existing = await Student.findOne({ email });
    if (existing) {
        throw new ApiError(409, 'Email already registered');
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 12);

    // Generate cross-DB student_id
    const student_id = uuidv4();

    const student = await Student.create({
        student_id,
        name,
        email,
        phone,
        password_hash,
        roll_number,
        department,
        year_of_study,
        gender,
        preferred_language,
        institution_id,
    });

    const tokens = generateTokens(student, 'student');

    return {
        user: sanitizeUser(student),
        ...tokens,
    };
}

// ─── Register Counsellor ───
export async function registerCounsellorService({ name, email, password, phone, employee_id, institution_id, specialization, languages, qualifications, max_slots_per_day, profile_bio }) {
    const existing = await Counsellor.findOne({ email });
    if (existing) {
        throw new ApiError(409, 'Email already registered');
    }

    const password_hash = await bcrypt.hash(password, 12);

    const counsellor = await Counsellor.create({
        name,
        email,
        phone,
        password_hash,
        employee_id,
        institution_id,
        specialization,
        languages,
        qualifications,
        max_slots_per_day,
        profile_bio,
    });

    const tokens = generateTokens(counsellor, 'counsellor');

    return {
        user: sanitizeUser(counsellor),
        ...tokens,
    };
}

// ─── Register Admin ───
export async function registerAdminService({ name, email, password, institution_id, role, permissions }) {
    const existing = await Admin.findOne({ email });
    if (existing) {
        throw new ApiError(409, 'Email already registered');
    }

    const password_hash = await bcrypt.hash(password, 12);

    const admin = await Admin.create({
        name,
        email,
        password_hash,
        institution_id,
        role,
        permissions,
    });

    const tokens = generateTokens(admin, 'admin');

    return {
        user: sanitizeUser(admin),
        ...tokens,
    };
}

// ─── Generic Login (works for student, peer, counsellor, admin) ───
export async function loginUserService(role, email, password) {
    const Model = modelMap[role];
    if (!Model) throw new ApiError(400, `Invalid role: ${role}`);

    const user = await Model.findOne({ email });
    if (!user) {
        throw new ApiError(401, 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
        throw new ApiError(401, 'Invalid email or password');
    }

    // Check active status
    if (user.is_active === false) {
        // console.log("you are here");
        throw new ApiError(403, 'Account is deactivated');
    }

    // If logging in as 'peer', verify student has peer role
    // console.log("user : ", user);
    if (role === 'student') {
        if (!user.roles || user.roles.includes('peer')){
            role = 'peer';
        }
    }

    // Update last_active (students and peers)
    if (role === 'student' || role === 'peer') {
        user.last_active_at = new Date();
        await user.save();
    }

    const tokens = generateTokens(user, role);
    console.log("user at auth service near login: ", user);
    console.log(role);
    return {
        user: sanitizeUser(user),
        ...tokens,
    };
}

// ─── Refresh Access Token ───
export async function refreshTokenService(refreshToken) {
    if (!refreshToken) {
        throw new ApiError(401, 'Refresh token missing');
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
        throw new ApiError(401, 'Invalid or expired refresh token');
    }

    const Model = modelMap[decoded.role];
    if (!Model) {
        throw new ApiError(401, 'Invalid token role');
    }

    const user = await Model.findById(decoded.id);
    if (!user) {
        throw new ApiError(401, 'User no longer exists');
    }

    if (user.is_active === false) {
        throw new ApiError(403, 'Account is deactivated');
    }

    // Issue new access token only (refresh stays same until expiry)
    const payload = buildTokenPayload(user, decoded.role);
    const accessToken = generateAccessToken(payload);

    return { accessToken, user: sanitizeUser(user), role: decoded.role };
}
