import express from "express";
import { handleLocalCompile } from "../controller/compile.js";

const compileRoute = express.Router();

compileRoute.post("/", handleLocalCompile);

export default compileRoute;
