import { getUserIdFromToken } from '../utils/auth.js';

const auth= async (req,res,next)=>{
    try{
        req.userId = getUserIdFromToken(req.headers.authorization);

        if (!req.userId) {
            return res.status(401).json({ message: 'Unauthenticated' });
        }

        next();//next is used to move to next middleware

    }catch(error){
        return res.status(401).json({ message: 'Unauthenticated' });
    }
};
export default auth;
