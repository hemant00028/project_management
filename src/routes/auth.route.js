import {Router} from "express"
import  {registerUser,login,logoutUser,getCurrentUser,verifyEmail,refreshAccessToken,resendEmailVerification,forgotPasswordRequest,resetForgotPassword,changeCurrentPassword} from "../controllers/auth.controller.js"
import {validate} from "../middlewares/validator.middlewares.js"
import  {userRegisterValidator,userLoginValidator,userChangeCurrentPasswordValidator,userResetForgotPasswordValidator,userForgotPasswordValidator} from "../validators/index.js";
import { verifyJwt } from "../middlewares/auth.middleware.js";


const router=Router();
//Unsecure routes
router.route("/register").post(userRegisterValidator(),validate,registerUser)
router.route("/login").post(userLoginValidator(),validate,login)
router.route("/verify-email/:verificationToken").get(verifyEmail)
router.route("/refresh-token").post(refreshAccessToken)
router.route("/forgot-password").post(userForgotPasswordValidator(),validate,forgotPasswordRequest);
router.route("/reset-password/:resetToken").post(userResetForgotPasswordValidator(),validate,resetForgotPassword)

//secure routes
router.route("/current-user").get(verifyJwt,getCurrentUser)
router.route("/change-password").post(verifyJwt,userChangeCurrentPasswordValidator(),validate,changeCurrentPassword);

router.route("/resend-email-verification").post(verifyJwt,resendEmailVerification)


router.route("/logout").post(verifyJwt,logoutUser)
export default router;