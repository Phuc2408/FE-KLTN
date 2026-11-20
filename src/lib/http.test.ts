import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { createApi } from './http';
vi.mock('./mock/config',()=>({isMockEnabled:()=>false}));

const response = (config: InternalAxiosRequestConfig, data: unknown, status=200): AxiosResponse =>
    ({config,data,status,statusText:String(status),headers:{}});

describe('Canonical auth HTTP errors and refresh',()=>{
    it('preserves nested FTISU error code and validation fields',async()=>{
        const api=createApi({baseURL:'/api'});
        api.defaults.adapter=async config=>response(config,{success:false,error:{code:'VALIDATION_ERROR',message:'Password mismatch',fields:{confirm_password:['Mismatch']}}});
        await expect(api.post('/v1/auth/reset-password')).rejects.toMatchObject({message:'Password mismatch',code:'VALIDATION_ERROR',fields:{confirm_password:['Mismatch']}});
    });
    it('serializes concurrent refresh and removes the old bearer after cookie migration',async()=>{
        let token: string|null='legacy-token';
        const refresh=vi.fn(async()=>{ await Promise.resolve(); token=null; return true as const; });
        const api=createApi({baseURL:'/api',getToken:()=>token,refreshAccessToken:refresh});
        const retried: InternalAxiosRequestConfig[]=[];
        api.defaults.adapter=async config=>{
            if(config.headers.get('Authorization')) throw new AxiosError('expired','ERR_BAD_REQUEST',config,undefined,response(config,{},401));
            retried.push(config); return response(config,{success:true});
        };
        await Promise.all([api.get('/projects'),api.get('/users/profile')]);
        expect(refresh).toHaveBeenCalledTimes(1);
        expect(retried).toHaveLength(2);
        expect(retried.every(config=>!config.headers.has('Authorization'))).toBe(true);
    });
});
