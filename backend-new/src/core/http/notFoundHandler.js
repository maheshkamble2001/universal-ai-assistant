import { AppError } from "../errors/AppError.js";
export function notFoundHandler(req,_res,next){next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`,{code:"ROUTE_NOT_FOUND",statusCode:404}));}
