
import Mailgen from "mailgen";
import nodemailer from "nodemailer";
const sendEmail=async(options)=>{
    const mailgenerator=new Mailgen({
        theme:"default",
        product:{
            name:"Task Manager",
            link:"http://taskmanagelink.com"
        }
    })
    const emailTextual=mailgenerator.generatePlaintext(options.MailgenContent);
    const emailHtml=mailgenerator.generate(options.MailgenContent);
    const transporter= nodemailer.createTransport({
        host:process.env.MAILTRAP_SMTP_HOST,
        port:process.env.MAILTRAP_SMTP_PORT,
        auth:{
            user:process.env.MAILTRAP_SMTP_USER,
            pass:process.env.MAILTRAP_SMTP_PASS
        }
     })
     const mail={
        from:"mail.taskmanager@example.com",
        to:options.email,
        subject:options.subject,
        text:emailTextual,
        html:emailHtml
     }
     try{
        await transporter.sendMail(mail)
     }
     catch(error){
        console.error("Email service failed silently.Make sure you have provided your MAILTRAP CREDENTIALS in .env file")
        console.error("Error: ",error)
     }
}
const emailVerificationMailgenContent=(username,verificationurl)=>{
    return{
        body:{
            name:username,
            intro:"Welcome to our app! we're excited to have you on board",
            action:{
                instructions:"To verify your email please click on the following button",
                button:{
                  color:"#22BC66",
                  text:"verify your email",
                  link:verificationurl
                },

            },
            outro:"Need help or have questions? Just reply to this email,we'd love to help"
        }
    }
}
const passwordResetMailgenContent=(username,passwordReseturl)=>{
    return{
        body:{
            name:username,
            intro:"Welcome to our app! we're excited to have you on board",
            action:{
                description:"To reset your password click on the following button",
                button:{
                  color:"#22BC66",
                  text:"verify your email",
                  link:passwordReseturl
                },

            },
            outro:"Need help or have questions? Just reply to this email,we'd love to help"
        }
    }
}

export {
    emailVerificationMailgenContent,
    passwordResetMailgenContent,
    sendEmail,
};