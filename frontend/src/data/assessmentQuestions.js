// PHQ-9 and GAD-7 — exact clinical questions
// Response options are the same for both: 0–3

export const RESPONSE_OPTIONS = [
    { value: 0, label: 'Not at all', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' },
    { value: 1, label: 'Several days', color: 'bg-amber-500/20 text-amber-400 border-amber-500/40' },
    { value: 2, label: 'More than half the days', color: 'bg-orange-500/20 text-orange-400 border-orange-500/40' },
    { value: 3, label: 'Nearly every day', color: 'bg-rose-500/20 text-rose-400 border-rose-500/40' },
];

export const PHQ9_QUESTIONS = [
    'Little interest or pleasure in doing things',
    'Feeling down, depressed, or hopeless',
    'Trouble falling or staying asleep, or sleeping too much',
    'Feeling tired or having little energy',
    'Poor appetite or overeating',
    'Feeling bad about yourself — or that you are a failure or have let yourself or your family down',
    'Trouble concentrating on things, such as reading the newspaper or watching television',
    'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual',
    'Thoughts that you would be better off dead or of hurting yourself in some way',
];

export const GAD7_QUESTIONS = [
    'Feeling nervous, anxious, or on edge',
    'Not being able to stop or control worrying',
    'Worrying too much about different things',
    'Trouble relaxing',
    'Being so restless that it\'s hard to sit still',
    'Becoming easily annoyed or irritable',
    'Feeling afraid as if something awful might happen',
];

export const MASLOW_OPTIONS = [
    { value: 0, label: 'Never', color: 'bg-rose-500/20 text-rose-400 border-rose-500/40' },
    { value: 1, label: 'Rarely', color: 'bg-orange-500/20 text-orange-400 border-orange-500/40' },
    { value: 2, label: 'Sometimes', color: 'bg-amber-500/20 text-amber-400 border-amber-500/40' },
    { value: 3, label: 'Often', color: 'bg-sky-500/20 text-sky-400 border-sky-500/40' },
    { value: 4, label: 'Always', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' },
];

export const MASLOW_QUESTIONS = [
    'I get enough restful sleep and feel physically energized for my classes',
    'I eat regular nutritious meals and take care of my physical health',
    'I am able to rest and recover without constant physical exhaustion',
    'I feel emotionally and physically safe in my campus or living environment',
    'My daily academic routine feels manageable and free from overwhelming fear or instability',
    'I feel financially and practically secure enough to focus on my studies',
    'I feel connected to friends, classmates, or peers who understand me',
    'I have someone in my family or social circle I can talk to when stressed',
    'I feel included and a sense of belonging in my college community',
    'I feel confident in my academic abilities and problem-solving skills',
    'I appreciate my own efforts even when exams or grades are challenging',
    'I feel respected and valued by peers, faculty, or family',
    'I feel a clear sense of purpose and direction in my studies or career goals',
    'I have opportunities to learn, create, or grow beyond just exam pressure',
    'I feel hopeful about my personal growth and future',
];

export const MASLOW_TIER_LABELS = {
    physiological: 'Physiological Needs',
    safety: 'Safety & Security',
    belonging: 'Love & Belonging',
    esteem: 'Esteem & Confidence',
    self_actualization: 'Self-Actualization',
};

export const TOOLS = {
    'PHQ-9': {
        name: 'PHQ-9',
        fullName: 'Patient Health Questionnaire',
        description: 'Screens for depression symptoms',
        questions: PHQ9_QUESTIONS,
        options: RESPONSE_OPTIONS,
        maxScore: 27,
        color: 'indigo',
        icon: '🧠',
        preamble: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
    },
    'GAD-7': {
        name: 'GAD-7',
        fullName: 'Generalized Anxiety Disorder Scale',
        description: 'Screens for anxiety symptoms',
        questions: GAD7_QUESTIONS,
        options: RESPONSE_OPTIONS,
        maxScore: 21,
        color: 'violet',
        icon: '💭',
        preamble: 'Over the last 2 weeks, how often have you been bothered by the following problems?',
    },
    MASLOW: {
        name: "Maslow's Needs",
        fullName: "Adapted Maslow's Hierarchy of Needs",
        description: 'Evaluates well-being across 5 student need tiers',
        questions: MASLOW_QUESTIONS,
        options: MASLOW_OPTIONS,
        maxScore: 100,
        color: 'emerald',
        icon: '🪷',
        preamble: 'Over the last 2 weeks, how consistently have the following needs been met in your student life?',
    },
};

export const SEVERITY_CONFIG = {
    minimal:           { label: 'Minimal',            color: 'text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-emerald-500/30', emoji: '😊' },
    mild:              { label: 'Mild',               color: 'text-amber-400',   bg: 'bg-amber-500/15',   border: 'border-amber-500/30',   emoji: '😐' },
    moderate:          { label: 'Moderate',            color: 'text-orange-400',  bg: 'bg-orange-500/15',  border: 'border-orange-500/30',  emoji: '😟' },
    moderately_severe: { label: 'Moderately Severe',   color: 'text-rose-400',    bg: 'bg-rose-500/15',    border: 'border-rose-500/30',    emoji: '😰' },
    severe:            { label: 'Severe',              color: 'text-red-400',     bg: 'bg-red-500/15',     border: 'border-red-500/30',     emoji: '🆘' },
};
