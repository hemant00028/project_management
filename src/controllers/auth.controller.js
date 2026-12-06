import { User } from "../models/user.model.js";
import { ApiResponse } from "../utils/api-response.js";
import { ApiError } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
  emailVerificationMailgenContent, 
  passwordResetMailgenContent, 
  sendEmail,
} from "../utils/mail.js";
import crypto from "crypto"
import jwt from "jsonwebtoken"

const generateAccessAndRefreshTokens = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });
    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(
      500,
      "Something went wrong while generating access token",
    );
  }
};

const registerUser = asyncHandler(async (req, res) => {
  const { email, username, password, role } = req.body;

  const existedUser = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (existedUser) {
    throw new ApiError(409, "User with email or username already exists", []);
  }

  const user = await User.create({
    email,
    password,
    username,
    isEmailVerified: false,
  });

  const { unHashedToken, hashedToken, tokenExpiry } =
    user.generateTemporaryToken();

  user.emailVerificationToken = hashedToken;
  user.emailVerificationExpiry = tokenExpiry;

  await user.save({ validateBeforeSave: false });

  await sendEmail({
    email: user?.email,
    subject: "Please verify your email",
    MailgenContent: emailVerificationMailgenContent(
      user.username,
      `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`,
    ),
  });

  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken -emailVerificationToken -emailVerificationExpiry",
  );

  if (!createdUser) {
    throw new ApiError(500, "Something went wrong while registering a user");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { user: createdUser },
        "User registered successfully and verification email has been sent on your email",
      ),
    );
});
const login=asyncHandler(async (req,res)=>{
    const {email,username,password}=req.body;
    if(!email || !password){
      throw new ApiError(400,"email or password is required")
    }
    const user=await User.findOne({email})
    if(!user){
      throw new ApiError(400,"User does not exist")
    }
   const isPasswordValid= await user.isPasswordCorrect(password)
   if(!isPasswordValid){
    throw new ApiError(400,"Invalid Credentials")
   }
   const {accessToken,refreshToken}=await generateAccessAndRefreshTokens(user._id)
   const loggedInUser=await User.findById(user._id).select("-password -refreshToken -emailVerificationToken -emailVerificationExpiry")
   const options={
    httpOnly:true,
    secure:true
   }
   res.status(200)
   .cookie("refreshToken",refreshToken,options)
   .cookie("accessToken",accessToken,options)
   .json(new ApiResponse(200,{
    user:loggedInUser,refreshToken,accessToken
   },"User logged in Sucessfully")
   )
})
const logoutUser=asyncHandler(async(req,res)=>{
  await User.findByIdAndUpdate(
    req.user._id,
    {
     $set:{
       refreshToken:"",
     },
    },
    {
      new:true,
    }
  );
  const options={
    httpOnly:true,
    secure:true
  }
  res.status(200)
  .clearCookie("refreshToken",options)
  .clearCookie("accessToken",options)
  .json( new ApiResponse(200,{},"User logout successfully"))
})
const getCurrentUser=asyncHandler(async(req,res)=>{
  return res.status(200).json(new ApiResponse(200,req.user,"current user fetched successfully"))
})
const verifyEmail=asyncHandler(async(req,res)=>{
  const {verificationToken}=req.params
  if(!verificationToken){
    throw new ApiError(400,"Email Verification token is missing");
  }
  const hashedToken=crypto.createHash("sha256").update(verificationToken).digest("hex")
  const user=await User.findOne(
    {
      emailVerificationToken:hashedToken,
      emailVerificationExpiry:{$gt:Date.now()}
    }
  )
  if(!user){
    throw new ApiError(400,"Token is invalid or Expired");
  }
  user.emailVerificationToken=undefined
  user.emailVerificationExpiry=undefined
  user.isEmailVerified=true
 await user.save({validateBeforeSave:false})
  res.status(200)
  .json(new ApiResponse(200,{isEmailVerified:true},"email is verified"))
})
const resendEmailVerification=asyncHandler(async(req,res)=>{
  const user=await User.findById(req.user?.id)
  if(!user){
    throw new ApiError(400,"Token is Invalid or Expired")
  }
  if(user.isEmailVerified){
    throw new ApiError(400,"Email is already verified")
  }
  const {hashedToken,unHashedToken,tokenExpiry}=user.generateTemporaryToken()
  user.emailVerificationToken = hashedToken;
  user.emailVerificationExpiry = tokenExpiry;

  await user.save({ validateBeforeSave: false });

  await sendEmail({
    email: user?.email,
    subject: "Please verify your email",
    MailgenContent: emailVerificationMailgenContent(
      user.username,
      `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`,
    ),
  });
  res.status(200)
  .json(new ApiResponse(200,{},"Mail has been sent to your email id"));
})
const refreshAccessToken=asyncHandler(async(req,res)=>{
  const incomingRefreshToken=req.cookies?.refreshToken || req.body?.refreshToken;
  if(!incomingRefreshToken){
    throw new ApiError(401,"Unauthorized access")
  }
  try{
    const decodeToken=jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET)
    const user= await User.findById(decodeToken?._id);
    if(!user){
      throw new ApiError(401,"Invalid Refresh Token")
    }
    if(incomingRefreshToken !==user.refreshToken){
      throw new ApiError(401,"Refresh token is expired")

    }
    const options={
      httpOnly:true,
      secure:true
    }
    const {accessToken,refreshToken:newRefreshToken}=await generateAccessAndRefreshTokens(user._id)
    user.refreshToken= newRefreshToken
   await user.save({validateBeforeSave:false});
   res.status(200)
   .cookie("accessToken",accessToken,options)
   .cookie("refreshToken",newRefreshToken,options)
   .json(new ApiResponse(200,{accessToken,refreshToken:newRefreshToken},"Access token Refreshed"))
  }
  catch(error){
    throw new ApiError(401,"Invalid Refresh token")
  }
})
const forgotPasswordRequest=  asyncHandler(async (req, res) => {
  const {email}= req.body
  const user=await User.findOne({email})
  if(!user){
    throw new ApiError(404,"User does not exist",[]);
  }
  const {unHashedToken,hashedToken,tokenExpiry}=user.generateTemporaryToken()
  user.forgotPasswordToken=hashedToken
  user.forgotPasswordExpiry=tokenExpiry
  await user.save({validateBeforeSave:false})
  await sendEmail({
    email:user.email,
    subject:"Password reset request",
    MailgenContent:passwordResetMailgenContent(
      user.username,
      `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unHashedToken}`
    )
  })
  return res.status(200).json(new ApiResponse(200,{},"Password Reset Mail has been sent to your mail id "))
})
const resetForgotPassword=asyncHandler(async(req,res)=>{
  const {resetToken}=req.params
  const {newPassword}=req.body
  const hashedToken=crypto.createHash("sha256").update(resetToken).digest("hex")
  const user=await User.findOne({
    forgotPasswordToken:hashedToken,
    forgotPasswordExpiry:{$gt:Date.now()}
  })
  if(!user){
    throw new ApiError(400,"Token is invalid or expired")
  }
  user.forgotPasswordExpiry=undefined
  user.forgotPasswordToken=undefined
  user.password=newPassword
  await user.save({validateBeforeSave:false})
  return res.status(200).json(new ApiResponse(200,{},"Password reset sucessfully"))
})
const changeCurrentPassword=asyncHandler(async(req,res)=>{
  const {oldPassword,newPassword}=req.body
  const user=await User.findById(req.user?.id)
 
  const isPasswordValid=await user.isPasswordCorrect(oldPassword);
  if(!isPasswordValid){
    throw new ApiError(400,"Invalid old password");
  }
  user.password=newPassword
  await user.save({validateBeforeSave:false})
  return res.status(200).json(new ApiResponse(200,{},"password changed sucessfully"))
})
export {registerUser,login,logoutUser,getCurrentUser,verifyEmail,refreshAccessToken,resendEmailVerification,forgotPasswordRequest,resetForgotPassword,changeCurrentPassword};