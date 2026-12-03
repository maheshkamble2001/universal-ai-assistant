export class AppError extends Error {
 constructor(message,{code="INTERNAL_ERROR",statusCode=500,details=null,cause}={}) { super(message,cause?{cause}:undefined); this.name="AppError"; this.code=code; this.statusCode=statusCode; this.details=details; Error.captureStackTrace?.(this,AppError); }
}
