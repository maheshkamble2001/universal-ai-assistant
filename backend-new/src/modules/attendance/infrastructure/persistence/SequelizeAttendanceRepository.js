import {Op} from "sequelize";
export class SequelizeAttendanceRepository {
 constructor({models}){if(!models?.tbl_scheme_attendance)throw new TypeError("Attendance Sequelize models are required.");this.model=models.tbl_scheme_attendance;}
 async listAttendance({filters,page,limit}){
  const where={};
  if(filters.schemeid!==undefined)where.schemeid=filters.schemeid;
  if(filters.student_code)where.student_code=filters.student_code;
  if(filters.status)where.status=filters.status;
  if(filters.from_date||filters.to_date){where.attendance_date={};if(filters.from_date)where.attendance_date[Op.gte]=filters.from_date;if(filters.to_date)where.attendance_date[Op.lte]=filters.to_date;}
  const result=await this.model.findAndCountAll({where,order:[["attendance_date","DESC"],["id","DESC"]],limit,offset:(page-1)*limit});
  return {rows:result.rows.map(row=>typeof row.toJSON==="function"?row.toJSON():row),count:result.count};
 }
}
