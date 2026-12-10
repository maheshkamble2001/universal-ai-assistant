export const ATTENDANCE_STATUSES=Object.freeze({PRESENT:"P",ABSENT:"A",WEEK_OFF:"WO",HOLIDAY:"H"});
export const ATTENDANCE_STATUS_VALUES=Object.freeze(Object.values(ATTENDANCE_STATUSES));
export function isAttendanceStatus(value){return ATTENDANCE_STATUS_VALUES.includes(value);}
