const mapping: Record<string, string> = {"fullName": "full_name", "dateOfBirth": "date_of_birth", "gender": "gender", "religion": "religion", "nationality": "nationality", "parentName": "guardian_name", "phone": "phone", "email": "student_email", "address": "home_address", "healthInfo": "health_info", "hobbies": "hobbies", "sports": "sports", "careerInterest": "career_interest", "nin": "parent_nin", "formerSchool": "former_school", "formerSchoolLocation": "former_school_location", "lin": "lin", "pleIndex": "ple_index", "pleEnglish": "ple_english", "pleMath": "ple_math", "pleScience": "ple_science", "pleSst": "ple_sst", "pleAggregates": "ple_aggregates", "pleDivision": "ple_division", "uceIndex": "uce_index", "uceAggregates": "uce_aggregates", "oLevelSchoolName": "o_level_school_name", "oLevelSchoolLocation": "o_level_school_location", "subjectCombination": "subject_combination"};

export function normalizeApplicant(row: any) {
 const payload = { ...(row.application_data || {}) };
 for (const [key, column] of Object.entries(mapping)) {
   if (row[column] !== null && row[column] !== undefined && row[column] !== '') payload[key] = row[column];
 }
 return { ...row, application_data: payload };
}
export function applicantAggregate(row: any): number | null {
 for (const value of [row.best_aggregate, row.ple_aggregates, row.uce_aggregates,
   row.application_data?.pleAggregates, row.application_data?.uceAggregates,
   row.aggregates?.pleAggregates, row.aggregates?.ple_aggregate, row.aggregates?.uceAggregates,
   row.aggregates?.uce_aggregates, row.aggregates?.o_level_points]) {
   if (value !== null && value !== undefined && String(value).trim() !== '' && /^\d{1,3}$/.test(String(value))) return Number(value);
 }
 return null;
}

export function answerText(value: unknown): string {
 if (value === null || value === undefined || value === '') return 'Not provided';
 if (typeof value === 'boolean') return value ? 'Yes' : 'No';
 if (Array.isArray(value)) return value.map(answerText).join(', ');
 if (typeof value === 'object') return Object.entries(value).map(([k,v]) => `${k}: ${answerText(v)}`).join('; ');
 return String(value);
}
export function answerLabel(key: string, payload: any): string {
 const label = payload?._fieldLabels?.[key];
 return typeof label === 'string' ? label : key.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, s => s.toUpperCase());
}
export const baseAnswerKeys = new Set(['fullName','full_name','dateOfBirth','date_of_birth','gender','formerSchool','former_school','email','student_email','phone','_fieldLabels']);
export function extraAnswerKeys(payload: any): string[] {
 return Object.keys(payload || {}).filter(key => !key.startsWith('_') && !key.startsWith('_') && !key.startsWith('_') && !key.startsWith('_') && !baseAnswerKeys.has(key));
}
