import { query } from '../config/postgres.js';
import { Student } from '../models/Student.js';
import { Resource } from '../models/Resource.js';
import { Questionnaire, ensureDefaultQuestionnaires } from '../models/Questionnaire.js';
import { ApiError } from '../utils/ApiError.js';
import {
    calculatePHQ9,
    calculateGAD7,
    calculateMaslow,
    calculateCustomAssessment,
} from '../utils/scoring.js';
import { createEscalationService } from './escalation.service.js';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8001';

const BUILTIN_SCORERS = {
    'PHQ-9': calculatePHQ9,
    'GAD-7': calculateGAD7,
    MASLOW: calculateMaslow,
};

/**
 * List active questionnaires for students (auto-seeds defaults if missing).
 */
export async function getAvailableQuestionnairesService() {
    await ensureDefaultQuestionnaires();
    return Questionnaire.find({ is_active: true })
        .sort({ is_system: -1, createdAt: 1 })
        .lean();
}

/**
 * Fallback feedback generator if Python AI service is unreachable.
 */
function buildFallbackAssessmentAnalysis(toolUsed, total, severity, domainScores) {
    let feedback = `Your ${toolUsed} score (${total}) indicates ${severity.replace('_', ' ')} level.`;
    const recommendations = [
        'Explore curated self-help resources in the MANAS Resource Library.',
        'Consider checking in with MANAS AI or a peer supporter.',
    ];
    let mlRiskLevel = 'low';
    let mlRiskScore = 20;

    if (severity === 'severe' || severity === 'moderately_severe') {
        mlRiskLevel = severity === 'severe' ? 'critical' : 'high';
        mlRiskScore = severity === 'severe' ? 85 : 68;
        recommendations.unshift('Connect with a campus counsellor via Referrals or Bookings.');
    } else if (severity === 'moderate') {
        mlRiskLevel = 'moderate';
        mlRiskScore = 45;
    }

    if (toolUsed === 'MASLOW' && domainScores) {
        const sorted = Object.entries(domainScores).sort((a, b) => a[1] - b[1]);
        if (sorted.length > 0) {
            feedback = `Your Adapted Maslow fulfillment is ${total}%. Focus area: ${sorted[0][0].replace('_', ' ')} (${sorted[0][1]}%).`;
        }
    }

    return {
        ml_risk_level: mlRiskLevel,
        ml_risk_score: mlRiskScore,
        sentiment_score: 0,
        sentiment_label: 'neutral',
        feedback,
        recommendations,
        intent_tags: [severity === 'minimal' ? 'mindfulness' : 'coping', 'stress'],
    };
}

/**
 * Submit a screening or psychological assessment.
 * Cross-DB flow: Score -> Python ML/NLP Analysis -> Postgres -> Mongo cache -> Resource Match -> Escalation
 */
export async function submitAssessmentService({
    studentId,
    institutionId,
    toolUsed,
    responses,
    triggeredBy = 'self',
    studentConcern = null,
}) {
    const normalizedTool = toolUsed.toUpperCase();

    // 1. Score responses using built-in scorer or dynamic Questionnaire
    let result;
    const builtinScorer = BUILTIN_SCORERS[normalizedTool];
    if (builtinScorer) {
        result = builtinScorer(responses);
    } else {
        await ensureDefaultQuestionnaires();
        const customTool = await Questionnaire.findOne({ code: normalizedTool, is_active: true }).lean();
        if (!customTool) {
            throw new ApiError(400, `Unsupported assessment tool: ${toolUsed}`);
        }
        const maxOpt = customTool.options?.length
            ? Math.max(...customTool.options.map((o) => o.value))
            : 3;
        result = calculateCustomAssessment(responses, customTool.questions.length, maxOpt);
    }

    const { total, maxScore, severity, domainScores } = result;
    let needsEscalation = result.needsEscalation || false;

    const values = Array.isArray(responses) ? responses : Object.values(responses);
    const rawResponses = {};
    values.forEach((val, i) => {
        rawResponses[`q${i + 1}`] = val;
    });

    // 2. Fetch recent score history for same tool (for ML trajectory feature)
    let historyScores = [];
    try {
        const histRes = await query(
            `SELECT total_score FROM phq_assessments
             WHERE institution_id = $1 AND student_id = $2 AND tool_used = $3
             ORDER BY taken_at ASC
             LIMIT 10`,
            [institutionId, studentId, normalizedTool]
        );
        historyScores = histRes.rows.map((r) => Number(r.total_score));
    } catch { /* ignore */ }

    // 3. Call Python ML/NLP service /assessment/analyze
    let mlAnalysis;
    try {
        const resp = await fetch(`${AI_SERVICE_URL}/assessment/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tool_used: normalizedTool,
                total_score: total,
                max_score: maxScore,
                severity_level: severity,
                responses: values,
                domain_scores: domainScores || null,
                history_scores: historyScores,
                student_concern: studentConcern || null,
            }),
        });
        if (!resp.ok) throw new Error(`AI service ${resp.status}`);
        mlAnalysis = await resp.json();
    } catch (err) {
        console.warn('⚠️ Assessment AI/ML analysis fallback used:', err.message);
        mlAnalysis = buildFallbackAssessmentAnalysis(normalizedTool, total, severity, domainScores);
    }

    if (mlAnalysis.ml_risk_level === 'high' || mlAnalysis.ml_risk_level === 'critical') {
        needsEscalation = true;
    }

    // 4. Insert into PostgreSQL (source of truth)
    const insertResult = await query(
        `INSERT INTO phq_assessments
            (institution_id, student_id, tool_used, total_score, severity_level, raw_responses,
             domain_scores, student_concern, ml_risk_level, ml_risk_score, sentiment_score,
             feedback, recommendations, triggered_by, flagged_for_escalation)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING id, student_id, tool_used, total_score, severity_level, domain_scores,
                   ml_risk_level, ml_risk_score, sentiment_score, feedback, recommendations,
                   triggered_by, flagged_for_escalation, taken_at`,
        [
            institutionId,
            studentId,
            normalizedTool,
            total,
            severity,
            JSON.stringify(rawResponses),
            domainScores ? JSON.stringify(domainScores) : null,
            studentConcern || null,
            mlAnalysis.ml_risk_level,
            mlAnalysis.ml_risk_score,
            mlAnalysis.sentiment_score,
            mlAnalysis.feedback,
            JSON.stringify(mlAnalysis.recommendations || []),
            triggeredBy,
            needsEscalation,
        ]
    );

    const assessment = insertResult.rows[0];

    // 5. Update MongoDB Student cache for PHQ/GAD clinical display
    if (normalizedTool === 'PHQ-9' || normalizedTool === 'GAD-7') {
        try {
            await Student.findOneAndUpdate(
                { student_id: studentId },
                {
                    latest_phq_score: total,
                    latest_phq_severity: severity,
                    latest_phq_taken_at: assessment.taken_at,
                }
            );
        } catch (mongoErr) {
            console.error('⚠️ Mongo cache update failed for student:', studentId, mongoErr.message);
        }
    }

    // 6. Match personalized self-help resources from MongoDB
    let recommendedResources = [];
    try {
        const intentTags = mlAnalysis.intent_tags || [];
        if (intentTags.length > 0) {
            recommendedResources = await Resource.find({
                is_active: true,
                tags: { $in: intentTags },
            })
                .sort({ like_count: -1, view_count: -1 })
                .limit(3)
                .select('title description type url thumbnail_url tags duration_mins target_severity')
                .lean();
        }
        if (recommendedResources.length === 0) {
            recommendedResources = await Resource.find({ is_active: true })
                .sort({ like_count: -1 })
                .limit(3)
                .select('title description type url thumbnail_url tags duration_mins target_severity')
                .lean();
        }
    } catch { /* ignore */ }

    // 7. Auto-create escalation if flagged
    let escalation = null;
    if (needsEscalation) {
        try {
            const escalationLevel =
                mlAnalysis.ml_risk_level === 'critical' || severity === 'severe' ? 5
                : mlAnalysis.ml_risk_level === 'high' || severity === 'moderately_severe' ? 4
                : result.q9Score >= 1 ? 4
                : 3;

            escalation = await createEscalationService({
                studentId,
                institutionId,
                triggerSource: 'phq_auto',
                severityLevel: escalationLevel,
                phqAssessmentId: assessment.id,
                sessionId: null,
            });
        } catch (escErr) {
            console.error('⚠️ Auto-escalation creation failed:', escErr.message);
        }
    }

    return {
        assessment,
        scoring: { total, maxScore, severity, needsEscalation, domainScores },
        mlAnalysis,
        recommendedResources,
        escalation,
    };
}

/**
 * Get assessment history for a student.
 */
export async function getAssessmentHistoryService(studentId, institutionId, { limit = 20, offset = 0 } = {}) {
    const [result, countResult] = await Promise.all([
        query(
            `SELECT id, tool_used, total_score, severity_level, domain_scores,
                    ml_risk_level, ml_risk_score, sentiment_score, feedback,
                    recommendations, triggered_by, flagged_for_escalation, taken_at
             FROM phq_assessments
             WHERE institution_id = $1 AND student_id = $2
             ORDER BY taken_at DESC
             LIMIT $3 OFFSET $4`,
            [institutionId, studentId, limit, offset]
        ),
        query(
            `SELECT COUNT(*) FROM phq_assessments WHERE institution_id = $1 AND student_id = $2`,
            [institutionId, studentId]
        ),
    ]);

    return {
        assessments: result.rows,
        total: parseInt(countResult.rows[0]?.count || '0', 10),
        limit,
        offset,
    };
}

/**
 * Get latest assessment for a student.
 */
export async function getLatestAssessmentService(studentId, institutionId) {
    const result = await query(
        `SELECT id, tool_used, total_score, severity_level, raw_responses, domain_scores,
                ml_risk_level, ml_risk_score, sentiment_score, feedback, recommendations,
                triggered_by, flagged_for_escalation, taken_at
         FROM phq_assessments
         WHERE institution_id = $1 AND student_id = $2
         ORDER BY taken_at DESC
         LIMIT 1`,
        [institutionId, studentId]
    );

    return result.rows[0] || null;
}

/**
 * Get assessment by ID (with ownership check).
 */
export async function getAssessmentByIdService(assessmentId, studentId, role) {
    const columns = role === 'student' || role === 'peer'
        ? 'id, student_id, tool_used, total_score, severity_level, raw_responses, domain_scores, ml_risk_level, ml_risk_score, sentiment_score, feedback, recommendations, triggered_by, flagged_for_escalation, taken_at'
        : 'id, student_id, tool_used, total_score, severity_level, domain_scores, ml_risk_level, ml_risk_score, triggered_by, flagged_for_escalation, taken_at';

    const result = await query(
        `SELECT ${columns} FROM phq_assessments WHERE id = $1`,
        [assessmentId]
    );

    if (result.rows.length === 0) {
        throw new ApiError(404, 'Assessment not found');
    }

    const assessment = result.rows[0];
    if ((role === 'student' || role === 'peer') && assessment.student_id !== studentId) {
        throw new ApiError(403, 'Access denied');
    }

    return assessment;
}
