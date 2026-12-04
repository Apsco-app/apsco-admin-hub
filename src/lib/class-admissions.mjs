export function classAdmissions(config = {}, settings = {}, classId = '') {
 const override = config.class_configs?.[classId];
 return {config: {...config, ...override}, settings: {...settings, ...override}};
}
export function classIsOpen(settings, date = new Date(Date.now()+10800000).toISOString().slice(0,10)) {
 return settings?.is_open === true && (!settings.opening_date || settings.opening_date <= date) && (!settings.deadline_date || settings.deadline_date >= date);
}
