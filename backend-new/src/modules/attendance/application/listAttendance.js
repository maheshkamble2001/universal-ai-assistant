import {isAttendanceStatus} from "../domain/attendanceStatus.js";
const MAX_PAGE_SIZE=100;
export function createListAttendance({attendanceRepository}){
 if(!attendanceRepository||typeof attendanceRepository.listAttendance!=="function")throw new TypeError("An AttendanceRepository implementation is required.");
 return async function listAttendance(input={}){
  const page=Number.parseInt(input.page??"1",10),limit=Number.parseInt(input.limit??"10",10);
  if(!Number.isInteger(page)||page<1)throw Object.assign(new Error("page must be a positive integer."),{code:"VALIDATION_ERROR"});
  if(!Number.isInteger(limit)||limit<1||limit>MAX_PAGE_SIZE)throw Object.assign(new Error(`limit must be between 1 and ${MAX_PAGE_SIZE}.`),{code:"VALIDATION_ERROR"});
  if(input.status&&!isAttendanceStatus(input.status))throw Object.assign(new Error("Attendance status is invalid."),{code:"VALIDATION_ERROR"});
  const filters={};
  if(input.schemeid!==undefined){const id=Number(input.schemeid);if(!Number.isInteger(id)||id<1)throw Object.assign(new Error("schemeid must be a positive integer."),{code:"VALIDATION_ERROR"});filters.schemeid=id;}
  if(input.student_code)filters.student_code=String(input.student_code).trim();
  if(input.status)filters.status=input.status;
  if(input.from_date)filters.from_date=String(input.from_date);
  if(input.to_date)filters.to_date=String(input.to_date);
  if(filters.from_date&&filters.to_date&&filters.from_date>filters.to_date)throw Object.assign(new Error("from_date must not be after to_date."),{code:"VALIDATION_ERROR"});
  const result=await attendanceRepository.listAttendance({filters,page,limit});
  return {records:result.rows,total:result.count,page,limit,totalPages:Math.ceil(result.count/limit)};
 };
}
