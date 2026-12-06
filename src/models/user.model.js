import mongoose,{Schema} from "mongoose";
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import crypto from "crypto"
const userschema=new Schema(
    {
    avatar:{
        type: {
            url:String,
            localPath:String,
        },
      default:{
        url:`https://placehold.co/200x200`,
        localPath:"",

      }  
    },
    username:{
        type:String,
        required:true, //mandatory field to save it in database 
        unique: true, //this field should be unique throughout mongodb
        lowercase:true,
        trim:true,
        index:true
    },
    email:{
        type:String,
        required:true,
        unique:true,
        lowercase:true,
        trim:true
    },
    fullName:{
        type:String,
        trim:true
    },
    password:{
        type:String,
        required: [true, "password is required"]
    },
    isEmailVerified:{
        type:Boolean,
        default:false
    },
    refreshToken:{
        type:String
    },
    forgotPasswordToken:{
        type:String,

    },
    forgotPasswordExpiry:{
        type:Date
    },
    emailVerificationToken:{
        type:String
    },
    emailVerificationExpiry:{
        type:Date
    }
},{
    timestamps:true,
},

);
userschema.pre("save", async function(){
    if(!this.isModified("password"))  return;
    this.password=await bcrypt.hash(this.password,10) //10 rounds
    
})
userschema.methods.isPasswordCorrect= async function (password) {
   return await bcrypt.compare(password , this.password)
};
userschema.methods.generateAccessToken=function(){
    return jwt.sign({
        _id: this._id,
        email:this.email,
        username:this.username
    },
    process.env.ACCESS_TOKEN_SECRET,
    {expiresIn:process.env.ACCESS_TOKEN_EXPIRY}
)
}
userschema.methods.generateRefreshToken=function(){
    return jwt.sign({
        _id: this._id,
        //email:this.email,
        //username:this.username
    },
     process.env.REFRESH_TOKEN_SECRET,
     {expiresIn:process.env.REFRESH_TOKEN_EXPIRY}
       )
}
userschema.methods.generateTemporaryToken=function(){
    const unHashedToken=crypto.randomBytes(20).toString("hex");
    const hashedToken=crypto.createHash("sha256")
    .update(unHashedToken)
    .digest("hex")
    const tokenExpiry=Date.now()+(20*60*1000)
    return {unHashedToken,hashedToken,tokenExpiry}
}

export const User= mongoose.model("User",userschema);