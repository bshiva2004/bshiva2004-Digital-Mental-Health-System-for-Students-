/**
 * Clinical & Psychological Assessment Scoring
 * Supports:
 * - PHQ-9 (Depression, 0–27)
 * - GAD-7 (Anxiety, 0–21)
 * - MASLOW (Adapted Maslow's Hierarchy of Needs for Students, 0–100 fulfillment %)
 * - Custom admin-configured questionnaires
 */

const PHQ9_SEVERITY_MAP = [
    { max: 4,  level: 'minimal' },
    { max: 9,  level: 'mild' },
    { max: 14, level: 'moderate' },
    { max: 19, level: 'moderately_severe' },
    { max: 27, level: 'severe' },
];

export function calculatePHQ9(responses) {
    const values = Array.isArray(responses)
        ? responses
        : Object.keys(responses).sort().map((k) => responses[k]);

    if (values.length !== 9) {
        throw new Error('PHQ-9 requires exactly 9 responses');
    }

    for (let i = 0; i < values.length; i++) {
        if (values[i] < 0 || values[i] > 3 || !Number.isInteger(values[i])) {
            throw new Error(`Invalid response value at Q${i + 1}: ${values[i]}. Must be 0, 1, 2, or 3.`);
        }
    }

    const total = values.reduce((sum, val) => sum + val, 0);
    const severity = PHQ9_SEVERITY_MAP.find((s) => total <= s.max).level;
    const q9Score = values[8];
    const needsEscalation = total >= 15 || q9Score >= 1;

    return { total, maxScore: 27, severity, needsEscalation, q9Score, domainScores: null };
}

const GAD7_SEVERITY_MAP = [
    { max: 4,  level: 'minimal' },
    { max: 9,  level: 'mild' },
    { max: 14, level: 'moderate' },
    { max: 21, level: 'severe' },
];

export function calculateGAD7(responses) {
    const values = Array.isArray(responses)
        ? responses
        : Object.keys(responses).sort().map((k) => responses[k]);

    if (values.length !== 7) {
        throw new Error('GAD-7 requires exactly 7 responses');
    }

    for (let i = 0; i < values.length; i++) {
        if (values[i] < 0 || values[i] > 3 || !Number.isInteger(values[i])) {
            throw new Error(`Invalid response value at Q${i + 1}: ${values[i]}. Must be 0, 1, 2, or 3.`);
        }
    }

    const total = values.reduce((sum, val) => sum + val, 0);
    const severity = GAD7_SEVERITY_MAP.find((s) => total <= s.max).level;
    const needsEscalation = total >= 15;

    return { total, maxScore: 21, severity, needsEscalation, domainScores: null };
}

/**
 * Adapted Maslow's Hierarchy of Needs (15 questions: 3 per tier, rated 0–4 fulfillment).
 * Tiers:
 *   Q1–Q3:   physiological
 *   Q4–Q6:   safety
 *   Q7–Q9:   belonging
 *   Q10–Q12: esteem
 *   Q13–Q15: self_actualization
 *
 * Returns overall fulfillment % (0–100), tier % scores, and unmet-need severity level.
 */
const MASLOW_TIERS = ['physiological', 'safety', 'belonging', 'esteem', 'self_actualization'];

export function calculateMaslow(responses) {
    const values = Array.isArray(responses)
        ? responses
        : Object.keys(responses).sort().map((k) => responses[k]);

    if (values.length !== 15) {
        throw new Error('Maslow assessment requires exactly 15 responses');
    }

    for (let i = 0; i < values.length; i++) {
        if (values[i] < 0 || values[i] > 4 || !Number.isInteger(values[i])) {
            throw new Error(`Invalid response value at Q${i + 1}: ${values[i]}. Must be 0–4.`);
        }
    }

    const domainScores = {};
    MASLOW_TIERS.forEach((tier, idx) => {
        const slice = values.slice(idx * 3, idx * 3 + 3);
        const pct = Math.round((slice.reduce((s, v) => s + v, 0) / 12) * 100);
        domainScores[tier] = pct;
    });

    const total = Math.round((values.reduce((s, v) => s + v, 0) / 60) * 100);

    // Map fulfillment % to severity of unmet psychological needs
    let severity = 'minimal';
    if (total < 25) severity = 'severe';
    else if (total < 45) severity = 'moderately_severe';
    else if (total < 65) severity = 'moderate';
    else if (total < 80) severity = 'mild';

    const needsEscalation = total <= 30 || (domainScores.physiological <= 25 && domainScores.safety <= 25);

    return { total, maxScore: 100, severity, needsEscalation, domainScores };
}

/**
 * Generic scoring for admin-created questionnaires.
 */
export function calculateCustomAssessment(responses, questionCount, maxOptionValue = 3) {
    const values = Array.isArray(responses)
        ? responses
        : Object.keys(responses).sort().map((k) => responses[k]);

    if (values.length !== questionCount) {
        throw new Error(`Assessment requires exactly ${questionCount} responses`);
    }

    for (let i = 0; i < values.length; i++) {
        if (values[i] < 0 || values[i] > maxOptionValue || !Number.isInteger(values[i])) {
            throw new Error(`Invalid response value at Q${i + 1}: ${values[i]}. Must be 0–${maxOptionValue}.`);
        }
    }

    const total = values.reduce((sum, val) => sum + val, 0);
    const maxScore = Math.max(questionCount * maxOptionValue, 1);
    const ratio = total / maxScore;

    let severity = 'minimal';
    if (ratio >= 0.75) severity = 'severe';
    else if (ratio >= 0.55) severity = 'moderately_severe';
    else if (ratio >= 0.35) severity = 'moderate';
    else if (ratio >= 0.18) severity = 'mild';

    return {
        total,
        maxScore,
        severity,
        needsEscalation: ratio >= 0.75,
        domainScores: null,
    };
}
