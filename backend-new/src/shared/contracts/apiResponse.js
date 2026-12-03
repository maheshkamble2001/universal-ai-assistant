export function successResponse(data,meta=undefined){return meta?{success:true,data,meta}:{success:true,data};}
export function errorResponse(message,{code="INTERNAL_ERROR",requestId=null}={}){return {success:false,message,code,requestId};}
