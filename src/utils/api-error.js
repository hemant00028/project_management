class ApiError extends Error{
    constructor(
        statuscode,
        message ="Something went wrong",
        errors=[],
        stack=""

    ){
        super(message)  //calling constructor of parent class
        this.statuscode=statuscode
        this.data=null
        this.message=message
        this.errors=errors
        if(stack){
            this.stack = stack;
        } else{
            Error.captureStackTrace(this,this.constructor)
        }
    }
}
export {ApiError};