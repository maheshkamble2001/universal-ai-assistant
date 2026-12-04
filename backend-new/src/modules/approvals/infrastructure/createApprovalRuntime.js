import {registerApprovalModels} from "./registerApprovalModels.js";
import {createSequelizeApprovalRepository} from "./sequelizeApprovalRepository.js";
import {createApprovalService} from "../application/approvalService.js";
import {createApprovalRouter} from "../api/createApprovalRouter.js";
export function createApprovalRuntime({supabase,authenticate}={}){if(!supabase||typeof authenticate!=="function")throw new TypeError("Supabase connection and authentication middleware are required.");const models=registerApprovalModels(supabase),repository=createSequelizeApprovalRepository(models),service=createApprovalService({repository}),router=createApprovalRouter({authenticate,service});return Object.freeze({models,repository,service,router});}