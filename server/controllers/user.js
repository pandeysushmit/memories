import bcrypt from 'bcrypt';//hashing password
import jwt from 'jsonwebtoken';//for creating token safely if user is authenticated and leave the site
import User from '../models/user.js';

export const signin = async (req,res)=>{
    const {email,password}=req.body;
    try{
        const existingUser=await User.findOne({email});

        if(!existingUser)
            return res.status(404).json({message:"User doesn't exist"});
        const isPasswordCorrect=await bcrypt.compare(password,existingUser.password);
        if(!isPasswordCorrect)
            return res.status(400).json({message:"Invalid Credentials"});
        const token= jwt.sign({email:existingUser.email,id: existingUser._id},'test',{expiresIn:"1h"});//test is secret key and expiresIn is time for which token is valid
        res.status(200).json({result:existingUser,token});
    }catch(error){
        res.status(500).json({message:"Something went wrong"});//500 is internal server error undefined
    }
}
export const signup = async (req,res)=>{
    const {email,password,confirmPassword,firstName,lastName}=req.body;
    try{
        const existingUser= await User.findOne({email});
        if(existingUser)
            return res.status(400).json({message:"User already exists"});

        if(password !== confirmPassword)
            return res.status(400).json({message:"Password don't match"});
        
        const hashedPassword= await bcrypt.hash(password,12);

        const result= await User.create({email,password:hashedPassword,name:`${firstName} ${lastName}`})

        const token =jwt.sign({email:result.email,id:result._id},'test',{expiresIn:'1hr'})
        res.status(201).json({result,token});
    }catch(error){
        res.status(500).json({message:"Something went wrong"});//500 is internal server error undefined
        console.log(error);
    }

};

export const getUsers = async (req, res) => {
    try {
        const searchQuery = req.query.search || '';
        const searchRegex = new RegExp(searchQuery, 'i');
        const users = await User.find({
            $or: [{ name: searchRegex }, { email: searchRegex }],
        }).select('_id name email id');

        const filteredUsers = users.filter((user) => String(user._id) !== String(req.userId) && String(user.id) !== String(req.userId));

        res.status(200).json(filteredUsers);
    } catch (error) {
        res.status(500).json({ message: 'Unable to fetch users' });
    }
};
