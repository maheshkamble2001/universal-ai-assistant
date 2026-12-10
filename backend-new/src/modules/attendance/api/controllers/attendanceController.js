export function createAttendanceController({listAttendance}){
 if(typeof listAttendance!=="function")throw new TypeError("listAttendance use case is required.");
 return {list:async(req,res,next)=>{try{const result=await listAttendance({...req.query});return res.status(200).json({code:200,message:"Attendance fetched successfully",data:result});}catch(error){return next(error);}}};
}
