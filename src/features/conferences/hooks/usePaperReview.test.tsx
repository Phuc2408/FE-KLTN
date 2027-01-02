import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePaperReview } from './usePaperReview';
import { conferenceService } from '../services/conference.service';
import type { Conference, Paper, PaperComment } from '../types/conference.type';
import { saveBlob } from '../utils/paper';

vi.mock('../services/conference.service',()=>({conferenceService:{getPaper:vi.fn(),getVersionPdf:vi.fn(),review:vi.fn(),completePaper:vi.fn(),addComment:vi.fn(),deleteComment:vi.fn()}}));
vi.mock('../utils/paper',async importOriginal=>({...await importOriginal<typeof import('../utils/paper')>(),saveBlob:vi.fn()}));
const person={id:'student',name:'Student',email:'student@example.com'};
const conference:Conference={id:'conference',name:'RIVF',description:'',website:'',deadline:null,maxPages:null,
    templateId:'article',templateName:'Article',templateContent:'',inviteCode:null,advisor:person,createdBy:person,
    reviewers:[{email:'lecturer@example.com',accountId:'lecturer',name:'Lecturer'}],memberEmails:[person.email],createdAt:''};
const paper:Paper={id:'paper',conferenceId:'conference',groupId:'group',projectId:'project',title:'Paper',groupName:'Group',
    memberEmails:[person.email],status:'approved',versions:[{id:'pdf-v2',number:2,fileName:'v2.pdf',size:100,pageCount:1,note:'',submittedAt:'',submittedBy:person}],
    comments:[],history:[],approvedVersionId:'pdf-v2',reviews:[],externalSubmissions:[],createdAt:'',updatedAt:''};

describe('PDF review actions',()=>{
    let root:Root, element:HTMLDivElement, current:ReturnType<typeof usePaperReview>;
    function Harness(){const state=usePaperReview('paper');useEffect(()=>{current=state;},[state]);return null;}
    beforeEach(async()=>{
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true); vi.clearAllMocks();
        vi.mocked(conferenceService.getPaper).mockResolvedValue({conference,paper,currentUserRole:'advisor'});
        vi.mocked(conferenceService.getVersionPdf).mockResolvedValue(new Blob(['%PDF-1.4']));
        vi.mocked(conferenceService.completePaper).mockResolvedValue({...paper,status:'completed'});
        vi.mocked(conferenceService.review).mockResolvedValue(paper);
        element=document.createElement('div');document.body.appendChild(element);root=createRoot(element);
        await act(async()=>root.render(createElement(Harness)));
    });
    afterEach(async()=>{await act(async()=>root.unmount());element.remove();vi.unstubAllGlobals();});
    it('downloads FINAL without confirming external submission',async()=>{
        await act(async()=>current.downloadFinal());
        expect(conferenceService.getVersionPdf).toHaveBeenLastCalledWith('paper','pdf-v2');
        expect(saveBlob).toHaveBeenCalled();
        expect(conferenceService.completePaper).not.toHaveBeenCalled();
        expect(current.paper?.status).toBe('approved');
    });
    it('confirms external submission only on the separate action, with an explicit PDF id',async()=>{
        await act(async()=>current.markSubmitted());
        expect(conferenceService.completePaper).toHaveBeenCalledWith('paper','pdf-v2');
        expect(current.paper?.status).toBe('completed');
    });
    it('sends the selected PDF id for review and reloads after a stale-version rejection',async()=>{
        vi.mocked(conferenceService.review).mockRejectedValue(Object.assign(new Error('New PDF'),{code:'PAPER_VERSION_STALE'}));
        await act(async()=>{await expect(current.review('approved','')).rejects.toMatchObject({code:'PAPER_VERSION_STALE'});});
        expect(conferenceService.review).toHaveBeenCalledWith('paper','approved','','pdf-v2');
        expect(conferenceService.getPaper).toHaveBeenCalledTimes(2);
    });
    it('shows the replies that stopped a deletion, and why it was refused',async()=>{
        const comment={id:'comment',versionId:'pdf-v2',parentId:null} as PaperComment;
        const answered={...paper,comments:[comment,{...comment,id:'reply',parentId:comment.id}]};
        vi.mocked(conferenceService.getPaper).mockResolvedValue({conference,paper:answered,currentUserRole:'advisor'});
        vi.mocked(conferenceService.deleteComment).mockRejectedValue(
            Object.assign(new Error('A comment with replies cannot be deleted.'),{code:'COMMENT_HAS_REPLIES'}));
        await act(async()=>current.deleteComment(comment));
        expect(current.paper?.comments).toHaveLength(2);
        expect(current.error).toBe('A comment with replies cannot be deleted.');
    });
});
