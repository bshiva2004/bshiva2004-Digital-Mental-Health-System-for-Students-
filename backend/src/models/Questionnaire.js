import { Schema, model } from 'mongoose';

const QuestionnaireSchema = new Schema({
    code:           { type: String, required: true, unique: true, uppercase: true, trim: true },
    title:          { type: String, required: true },
    full_name:      { type: String, required: true },
    description:    { type: String, default: '' },
    preamble:       { type: String, default: '' },
    icon:           { type: String, default: '🧠' },
    color:          { type: String, default: 'indigo' },
    max_score:      { type: Number, required: true, default: 27 },
    is_maslow:      { type: Boolean, default: false },
    is_system:      { type: Boolean, default: false },
    is_active:      { type: Boolean, default: true },
    options: [{
        value: { type: Number, required: true },
        label: { type: String, required: true },
    }],
    questions: [{
        text:   { type: String, required: true },
        domain: { type: String, default: 'general' },
    }],
}, { timestamps: true });

export const Questionnaire = model('Questionnaire', QuestionnaireSchema);

const DEFAULT_OPTIONS_0_3 = [
    { value: 0, label: 'Not at all' },
    { value: 1, label: 'Several days' },
    { value: 2, label: 'More than half the days' },
    { value: 3, label: 'Nearly every day' },
];

const MASLOW_OPTIONS_0_4 = [
    { value: 0, label: 'Never' },
    { value: 1, label: 'Rarely' },
    { value: 2, label: 'Sometimes' },
    { value: 3, label: 'Often' },
    { value: 4, label: 'Always' },
];

export const DEFAULT_QUESTIONNAIRES = [
    {
        code: 'PHQ-9',
        title: 'PHQ-9',
        full_name: 'Patient Health Questionnaire',
        description: 'Screens for depression symptoms',
        preamble: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
        icon: '🧠',
        color: 'indigo',
        max_score: 27,
        is_maslow: false,
        is_system: true,
        is_active: true,
        options: DEFAULT_OPTIONS_0_3,
        questions: [
            { text: 'Little interest or pleasure in doing things', domain: 'anhedonia' },
            { text: 'Feeling down, depressed, or hopeless', domain: 'mood' },
            { text: 'Trouble falling or staying asleep, or sleeping too much', domain: 'sleep' },
            { text: 'Feeling tired or having little energy', domain: 'energy' },
            { text: 'Poor appetite or overeating', domain: 'appetite' },
            { text: 'Feeling bad about yourself — or that you are a failure or have let yourself or your family down', domain: 'self_worth' },
            { text: 'Trouble concentrating on things, such as reading the newspaper or watching television', domain: 'concentration' },
            { text: 'Moving or speaking so slowly that other people could have noticed? Or the opposite — being so fidgety or restless that you have been moving around a lot more than usual', domain: 'psychomotor' },
            { text: 'Thoughts that you would be better off dead or of hurting yourself in some way', domain: 'self_harm' },
        ],
    },
    {
        code: 'GAD-7',
        title: 'GAD-7',
        full_name: 'Generalized Anxiety Disorder Scale',
        description: 'Screens for anxiety symptoms',
        preamble: 'Over the last 2 weeks, how often have you been bothered by any of the following problems?',
        icon: '💭',
        color: 'violet',
        max_score: 21,
        is_maslow: false,
        is_system: true,
        is_active: true,
        options: DEFAULT_OPTIONS_0_3,
        questions: [
            { text: 'Feeling nervous, anxious, or on edge', domain: 'anxiety' },
            { text: 'Not being able to stop or control worrying', domain: 'worry_control' },
            { text: 'Worrying too much about different things', domain: 'excessive_worry' },
            { text: 'Trouble relaxing', domain: 'relaxation' },
            { text: "Being so restless that it's hard to sit still", domain: 'restlessness' },
            { text: 'Becoming easily annoyed or irritable', domain: 'irritability' },
            { text: 'Feeling afraid as if something awful might happen', domain: 'dread' },
        ],
    },
    {
        code: 'MASLOW',
        title: "Maslow's Needs",
        full_name: "Adapted Maslow's Hierarchy of Needs Assessment",
        description: 'Evaluates student well-being across 5 psychological & life-need tiers',
        preamble: 'Over the last 2 weeks, how consistently have the following needs been met in your student life?',
        icon: '🪷',
        color: 'emerald',
        max_score: 100,
        is_maslow: true,
        is_system: true,
        is_active: true,
        options: MASLOW_OPTIONS_0_4,
        questions: [
            { text: 'I get enough restful sleep and feel physically energized for my classes', domain: 'physiological' },
            { text: 'I eat regular nutritious meals and take care of my physical health', domain: 'physiological' },
            { text: 'I am able to rest and recover without constant physical exhaustion', domain: 'physiological' },
            { text: 'I feel emotionally and physically safe in my campus or living environment', domain: 'safety' },
            { text: 'My daily academic routine feels manageable and free from overwhelming fear or instability', domain: 'safety' },
            { text: 'I feel financially and practically secure enough to focus on my studies', domain: 'safety' },
            { text: 'I feel connected to friends, classmates, or peers who understand me', domain: 'belonging' },
            { text: 'I have someone in my family or social circle I can talk to when stressed', domain: 'belonging' },
            { text: 'I feel included and a sense of belonging in my college community', domain: 'belonging' },
            { text: 'I feel confident in my academic abilities and problem-solving skills', domain: 'esteem' },
            { text: 'I appreciate my own efforts even when exams or grades are challenging', domain: 'esteem' },
            { text: 'I feel respected and valued by peers, faculty, or family', domain: 'esteem' },
            { text: 'I feel a clear sense of purpose and direction in my studies or career goals', domain: 'self_actualization' },
            { text: 'I have opportunities to learn, create, or grow beyond just exam pressure', domain: 'self_actualization' },
            { text: 'I feel hopeful about my personal growth and future', domain: 'self_actualization' },
        ],
    },
];

export async function ensureDefaultQuestionnaires() {
    for (const q of DEFAULT_QUESTIONNAIRES) {
        const exists = await Questionnaire.findOne({ code: q.code }).select('_id').lean();
        if (!exists) {
            await Questionnaire.create(q);
        }
    }
}
