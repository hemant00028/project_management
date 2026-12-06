import {User} from "../models/user.model.js"
import {Project} from "../models/project.models.js"
import { ProjectMember } from "../models/projectmember.models.js"
import {ApiResponse} from "../utils/api-response.js"
import {ApiError} from "../utils/api-error.js"
import {asyncHandler} from "../utils/async-handler.js"
import mongoose, { Mongoose } from "mongoose"
import { UserRolesEnum } from "../utils/constants.js"
import { name } from "nodemailer/lib/package-info.js"


const getProjects=asyncHandler(async(req,res)=>{
    const projects=await ProjectMember.aggregate([
        {
            $match:{
                user:new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup:{
                from:"projects",
                localField:"project",
                foreignField:"_id",
                as:"projects",
                pipeline:[
                    {
                     $lookup:{
                        from:"projectmembers",
                        localField:"_id",
                        foreignField:"project",
                        as:"projectmembers"
                     }
                    },{
                        $addFields:{
                            members:{
                                $size:"$projectmembers"
                            }
                        }
                    }
                ]

            }
        },
        {
            $unwind:"$projects"
        },
        {
            $project:{
                projects:{
                  _id:1,
                  name:1,
                  description:1,
                  members:1,
                  createdBy:1,
                  
                },
               role:1,
               _id:0 
            }
        }
        
    ]);

    return res.status(200).json(new ApiResponse(200,projects,"project fetched successfully"))
})

const createProject= asyncHandler(async(req,res)=>{
    const {name,description}=req.body
    const project= await Project.create({
          name,
          description,
          createdBy: new mongoose.Types.ObjectId(req.user._id)
    })
    await ProjectMember.create({
        user: new mongoose.Types.ObjectId(req.user._id),
        project: new mongoose.Types.ObjectId(project._id),
        role:UserRolesEnum.ADMIN
    })
    return res.status(200).json(new ApiResponse(200,project,"project created successfully"))
});
const updateProject=asyncHandler(async(req,res)=>{
    const {name,description}=req.body;
    const {projectId}=req.params
    const project=await Project.findByIdAndUpdate(
        projectId,
        {
            name,
            description
        },
        {new:true}
    )
    if(!project){
        throw new ApiError(404,"project not found");
    }
    return res.status(200).json(new ApiResponse(200,project,"project updated successfully"))
});

const deleteProject=asyncHandler(async(req,res)=>{
    const {projectId}=req.params;
    const project=await Project.findByIdAndDelete(projectId)
    if(!project){
        throw new ApiError(404,"project not found")
    }
    return res.status(200).json(new ApiResponse(200,project,"project deleted successfully"))
});

const getProjectById=asyncHandler(async(req,res)=>{
    const {projectId}=req.params;
    const project=await Project.findById(projectId);
    if(!project){
        throw new ApiError(404,"project not found")
    }
    return res.status(200).json(new ApiResponse(200,project,"Project fetched Successfully"))
});

const addMembersToProject=asyncHandler(async(req,res)=>{
    const {email,role}=req.body
    const {projectId}=req.params
    const user=await User.findOne({email})
    if(!user){
        throw new ApiError(404,"User does not exist")
    }
    await ProjectMember.findOneAndUpdate(
        {
            user:new mongoose.Types.ObjectId(user._id),
            project:new mongoose.Types.ObjectId(projectId)
        },{
            user:new mongoose.Types.ObjectId(user._id),
            project:new mongoose.Types.ObjectId(projectId),
            role:role
        },
        {
            new:true,
            upsert:true
        }
    )
        return res.status(200).json(new ApiResponse(200,{},"Member added successfully"))
})