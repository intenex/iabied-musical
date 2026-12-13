#pragma once
#include "groom.hpp"
#include "performance.hpp"

namespace jf {
struct Costume {
    Mesh& g;
    Role who;
    const Pose& pose;
    const Frame *b;
    Frame chest,head;
    Head face;
    bool man,elder,kid;
    Paint outer,tee,trousers;
    float k,w,fold;
    Costume(Mesh& out,Role id,const Pose& p)
        :g(out),who(id),pose(p),b(p.bone),chest(b[CHEST]),head(p.skull(id)),face(id,p.e),
        man(face.man),elder(face.elder),kid(face.kid),
        outer(elder?0x702d33:man?0x445d75:kid?0xd29334:0xb6a28f,elder?VELVET:man?DENIM:KNIT,.78f),
        tee(elder?0x91887e:man?0xc28841:kid?0xacc4ba:0x403735,JERSEY,.78f),
        trousers(man?0x28282d:0x2a2a35,DENIM,.76f) {
        k=len(b[NECK].o-chest.o)/156.2f;
        w=len(b[UPPER_L].o-b[UPPER_R].o)/334.f;
        fold=sat((b[THIGH_L].z.y+b[THIGH_R].z.y+1.3f)*.35f);
    }
    void neck(){
        // A continuous tapered neck blends chest, clavicle and skull. Two
        // shallow muscle ridges tighten on the side away from a head turn.
        V top=head.at({0,-27,-22});
        g.patch(74,38,[&](float u,float t){
            float a=(u-.5f)*tau,c=cosf(a),s=sinf(a);
            float q=ss(0,1,t);
            V low=trunk(a,1,0,-.8f)-chest.y*2.15f;
            V anchor=chest.at(V{0,151,0}*k);
            V pos=mix(anchor,top,t)+chest.z*(3*k*sinf(t*pi));
            V side=unit(mix(chest.x,b[HEAD].x,.72f*q));
            V fwd=unit(mix(chest.z,b[HEAD].z,.72f*q));
            float r=(man?50:44)+5*ss(.55f,1,t);
            float muscle=2.7f*bell((fabsf(s)-(.36f+.52f*t))/.12f)*ss(0,.39f,t)*ss(-.05f,.5f,c);
            pos+=w*((r+muscle)*s*side+(r+muscle+3)*c*fwd);
            pos=mix(low,pos,1-powf(1-t,4.1f));
            float shadow=1.f-.31f*ss(.29f,.85f,t);
            V color=face.complexion*shadow;
            return Vertex(pos,Paint(color,SKIN,.63f),Q{u*345,t*200,0,0});
        },true);
    }
    // The collar and all the trim sample the same tailored surface as the
    // shirt fronts, so the seam stays in register as the spine bends.
    V trunk(float a,float t,int layer,float offset=0)const{
        float ca=cosf(a),sa=sinf(a),front=sat(ca);
        bool jacket=layer>0;
        float scoop=powf(front,2.f);
        float top=jacket?169-34*scoop:160-(man?48:57)*scoop;
        float y=mix(jacket?(man?-320.f:-359.f):-304.f,top,t);
        static constexpr P chestW[]={{-370,174},{-310,165},{-246,149},{-170,143},{-90,150},{-16,161},{55,172},{92,177},{120,161},{148,122},{164,74},{174,57}};
        static constexpr P chestD[]={{-370,121},{-298,113},{-175,102},{-90,102},{-12,113},{38,107},{95,92},{133,73},{160,61},{173,53}};
        float rx=profile(chestW,y),rz=profile(chestD,y);
        float outerR=jacket?(man?9:14):0;
        float h=ss(.70f,.97f,t);
        float fat=elder?44*bell((y+122)/162):0;
        float crease=(3.1f*sinf(7*a+.019f*y)+1.65f*sinf(13*a-.011f*y)+1.7f*sinf(21*a+.006f*y))*(1-h);
        crease+=bell((y+172+33*sa)/82)*(3.1f*sinf(y*.086f+3*sa)+1.3f*sinf(y*.14f+sa));
        float pad=outerR+offset+crease*(jacket?1.12f:.52f);
        // Drop the shoulder into the sleeve, then fold inward into the collar.
        float neck=ss(jacket?.885f:.86f,1,t);
        float shoulder=bell((t-.883f)/.056f)*sq(sa);
        rx=mix(rx+(jacket?4.f:1.f)*shoulder, (man?65.f:62.f)+(jacket?(man?1.f:3.f):0.f),neck);
        rz=mix(rz,64+12*front+(jacket?5:0),neck);
        if(!jacket)pad-=9*shoulder;
        else {
            // The material is held under the collar bone, then softens
            // into a dropped shoulder seam rather than a straight yoke.
            y-=7*shoulder;
            pad+=1.6f*bell((fabsf(sa)-.62f)/.13f)*ss(.53,.76,t);
            pad-=1.96f*bell((fabsf(sa)-.74f)/.065f)*ss(.53,.76,t);
        }
        float c0=1;
        V p={(rx+pad+fat*.5f)*sa*w,y*k,(rz+pad+fat)*ca*c0*w};
        p.z+=w*(8*bell((y-33)/104)+(!man&&!kid?11.f*bell((fabsf(sa)-.42f)/.43f,(y-2)/67)*front:0));
        if(jacket)p.y+=k*((2.2f*sinf(3*a)+4.1f*sa+5.4f*sinf(7*a)*ss(.55f,0,t))*(1-neck));
        V lo=b[HIPS].at(p+Y*(255.6f*k));
        V world=mix(lo,chest.at(p),ss(-290,-44,y));
        if(jacket){
            float fit=ss(.45f,.88f,fabsf(sa))*ss(.61f,.83f,t)*ss(1,.91f,t);
            V shoulderPos=b[sa>0?UPPER_L:UPPER_R].o;
            V diff=shoulderPos-chest.at(V{(sa>0?1.f:-1.f)*165.f*w,92*k,0});
            world+=diff*fit*.51f;
        }
        return world;
    }
    float edge(float t,float s)const{
        float curl=.018f*sinf(6*t+s)+.014f*sinf(14*t-s);
        if(elder)return .11f+.28f*ss(.43f,.92f,t);
        if(man)return .289f+curl+.103f*ss(.28f,.92f,t)+.31f*ss(.908f,1,t);
        return .49f+.11f*(1-t)+curl+.532f*ss(.91f,1,t);
    }
    void tops(){
        g.patch(98,54,[&](float u,float t){
            float a=(u-.5f)*tau;
            return Vertex(trunk(a,t,0),tee,Q{a*128,t*441,0,0});
        },true);
        // Rolled jersey tape on the crew neck, including the shadow of the seam.
        g.patch(124,9,[&](float u,float v){
            float a=(u-.5f)*tau;
            return Vertex(trunk(a,.966f+.034f*v,0,.8f+1.3f*sinf(pi*v)),
                tee.tint(.84f+.19f*sinf(pi*v)),Q{a*74,v*17,1,0});
        },true);
        g.tube(112,7,[&](float t){return four(trunk((t-.5f)*tau,.967f,0,1.17f),.76f);},tee.tint(.76f));
        g.tube(128,9,[&](float t){return four(trunk((t-.5f)*tau,.999f,0,-1.5f),3.72f);},tee.tint(.88f));
        g.patch(136,72,[&](float u,float t){
            float a=mix(edge(t,1),tau-edge(t,-1),u);
            return Vertex(trunk(a,t,1),outer,Q{a*152,t*481,0,0});
        });
        for(float s:{-1.f,1.f}){
            float band=man?.145f:.22f;
            auto trim=[&](float u,float t,float more){
                float a=s*(edge(t,s)+(u-.23f)*band);
                return trunk(a,t,1,more+3.f+sinf(pi*u)*1.65f);
            };
            g.patch(12,96,[&](float u,float t){
                float shade=.94f+.061f*sinf(pi*u)-.12f*bell((u-.92f)/.04f);
                return Vertex(trim(u,t,0),outer.tint(shade),Q{u*band*154,t*498,1,0});
            },false,s);
            for(float u:{0.f,1.f})
                g.tube(86,8,[&](float t){return four(trim(u,t,-1.21f),man?1.63f:2.76f);},outer.tint(.935f));
            if(man){
                for(float u:{.11f,.88f})
                    for(int i=0;i<84;i++){
                        float t=i/84.f;
                        g.rod(trim(u,t,.3f),trim(u,t+.0079f,.3f),.32f,Paint(0xbbaa88),4);
                    }
                for(int i=0;i<6;i++){
                    float t=.108f+i*.133f;
                    if(s<0){
                        V at=trim(.47f,t,2);
                        Scope button(g,Frame::look(at,chest.z+chest.x*.3f*s,chest.y));
                        g.oval({0,0,0},{5.9f,5.9f,2.23f},Paint(0x533a29,GLAZE,.33f),20,8);
                        g.oval({0,0,1.74f},{4.2f,4.2f,.54f},Paint(0x30221c),20,7);
                        for(float q:{-1.f,1.f})g.rod({-1.68f,q,2.25f},{1.68f,q,2.25f},.42f,outer,6);
                    }else g.rod(trim(.35f,t-.014f,.3f),trim(.35f,t+.014f,.3f),.83f,outer.tint(.56f));
                }
                collar(s);
            }
            if(!man||s>0)pocket(s);
        }
    }
    void collar(float s){
        // A bias-cut collar, fitted against the moving shirt shell.
        // Along the front edge, the fabric folds back into a sharp point.
        auto point=[&](float u,float v,float pad=0.f){
            // The front corners are cut on straight lines on the flat
            // pattern, then draped over the animated radius of the chest.
            float t=mix(.995f,.835f+.082f*ss(0,.295f,u),v);
            float a=mix(mix(.62f,.465f,v),pi,u);
            float x=(1-v)*(42+u*167)+v*(85+u*218);
            float f=ss(.408f,.08f,u);
            float lift=5.6f+3.1f*sinf(pi*v)+pad;
            if(f>0){
                float lo=.27f,hi=1.44f;
                for(int i=0;i<8;i++){
                    float guess=(lo+hi)*.5f;
                    float r=dot(trunk(s*guess,t,1,lift)-chest.o,chest.x)*s/w;
                    if(r<x)lo=guess;else hi=guess;
                }
                a=mix(a,.5f*(lo+hi),f);
            }
            V p=trunk(s*a,t,1,lift);
            p+=chest.y*(k*(13-16*f)*(1-v));
            p+=chest.z*(w*(3*f*(1-v)-1.8f));
            if(u<.19f){
                V q=trunk(s*.466f,t,1,10);
                p+=chest.z*ss(.19f,0,u)*std::max(0.f,dot(q-p,chest.z))*ss(.05f,.58f,v);
            }
            return p;
        };
        g.patch(74,24,[&](float u,float v){
            return Vertex(point(u,v),outer.tint(.88f+.197f*ss(0,.44f,v)),Q{u*292,v*84,0,0});
        },false,-s);
        g.patch(49,5,[&](float u,float v){
            return Vertex(mix(point(u,0),trunk(s*mix(.69f,pi,u),.943f,1,-6),v),outer.tint(.68f),
                          Q{u*211,v*34,0,0});
        },false,s);
        for(float v:{1.f,0.f})
            g.tube(83,9,[&](float u){return four(point(u,v,-1.4f),v>0?2.f:2.56f);},outer.tint(.91f));
        g.tube(39,8,[&](float v){return four(point(0,v,-1.22f),1.92f);},outer.tint(.97f));
        auto thread=Paint(0xb7a792);
        for(int j=0;j<55;j++){
            float u0=(j+.23f)/55.f,u1=(j+.82f)/55.f;
            g.rod(point(u0,.936f,.25f),point(u1,.936f,.25f),.32f,thread,4);
        }
        for(int j=0;j<15;j++)
            g.rod(point(.016f,j/16.f,.37f),point(.016f,(j+.62f)/16,.37f),.34f,thread,5);
    }
    void pocket(float s){
        auto at=[&](float u,float v,float d=0.f){
            float a=s*mix(man?.69f:.93f,man?1.25f:1.52f,u);
            float t=(man?.46f:.111f)+v*.22f-.031f*(1-fabsf(2*u-1))*(1-v);
            return trunk(a,t,1,3.08f+d+3.46f*sinf(pi*u)*v);
        };
        g.patch(22,18,[&](float u,float v){
            return Vertex(at(u,v),outer.tint(.955f),Q{u*104,v*111,0,0});
        },false,s);
        for(float u:{0.f,1.f})g.tube(19,6,[&](float t){return four(at(u,t),1.15f);},outer.tint(.85f));
        g.tube(28,6,[&](float t){return four(at(t,0),1.13f);},outer.tint(.85f));
        g.tube(28,8,[&](float t){return four(at(t,1),man?2.23f:4.8f);},outer.tint(1.13f));
        for(int j=0;j<24;j++)g.rod(at(j/24.f,.89f,.83f),at((j+.69f)/24,.89f,.83f),.33f,outer.tint(1.4f),4);
    }
    void limb(V a,V b0,V c,float sign,bool arm){
        if(arm)a-=sign*chest.x*(24*w)+chest.y*(24*k);
        const V upper=unit(b0-a),lower=unit(c-b0);
        const float l1=len(b0-a),l2=len(c-b0);
        const float roll=arm?(man?.265f:.56f):1.f;
        const float cap=arm?62.f:77.f;
        float thick=w*(arm?.925f:.99f);
        V axis=arm?chest.x:b[HIPS].x;
        V side=unit(axis-dot(axis,upper)*upper,chest.z);
        auto dir=[&](float q){return unit(mix(upper,lower,ss(-.39f,.41f,q)),upper);};
        auto section=[&](float q){
            float d=arm?.255f:.18f;
            V center;
            if(q<=-1)center=a+upper*((1+q)*l1);
            else if(q<=-d)center=b0+upper*q*l1;
            else if(q>=d)center=b0+lower*q*l2;
            else{
                float t=.5f+.5f*q/d;
                V p=b0-upper*(d*l1),r=b0+lower*(d*l2);
                center=mix(mix(p,b0,t),mix(b0,r,t),t);
            }
            V tangent=dir(q);
            V guide=rot(side,cross(upper,lower)/std::max(.001f,len(cross(upper,lower))),
                acosf(std::clamp(dot(upper,lower),-1.f,1.f))*ss(-.39f,.41f,q));
            V y=unit(cross(tangent,guide),chest.z);
            return Frame{center,cross(y,tangent),y,tangent};
        };
        float start=-1.f-(cap*thick)/l1;
        auto surface=[&](float q,float a,float cuff){
            auto f=section(q);
            float wave=arm?.11f:.085f;
            float pos=q*(q<0?l1:l2);
            float loose=arm?1.08f:.8f;
            float fold=loose*bell((q-.014f)/.47f);
            float phi=pos*wave+1.5f*sinf(a+sign)+1.17f*sinf(2*a+.008f*pos);
            float rumple=fold*(3.6f*sinf(phi)+1.47f*sinf(phi*2.03f)+1.44f*sinf(2.68f*phi));
            float r;
            if(arm)r=69.f-14.5f*ss(-.99f,-.26f,q)+2.f*bell(q/.36f)-13*ss(.01f,.62f,q);
            else r=78-24*ss(-1,0,q)+4.f*bell((q-.34f)/.24f)-14.f*ss(.49f,.91f,q);
            float dome=q<-1?root(1-sq((q+1)/(1+start))):1;
            r+=rumple+1.63f*sinf(4*a+q*3)+.83f*sinf(8*a-q);
            if(cuff>0)r+=3.15f+2.67f*sinf(pi*cuff);
            V unit=f.x*cosf(a)+f.y*sinf(a);
            return f.o+unit*(thick*r*dome);
        };
        Paint fabric=arm?outer:trousers;
        g.patch(42,67,[&](float u,float t){
            float q=mix(start,roll,t);
            float shade=1-.064f*bell((q-.05f)/.14f);
            return Vertex(surface(q,u*tau,0),fabric.tint(shade),Q{u*(arm?345.f:381.f),t*(l1+l2*roll+cap),0,0});
        },true);
        if(arm){
            float length=man?.21f:.28f;
            g.patch(46,14,[&](float u,float t){
                float q=roll-length*(1-t)+.018f*sinf(tau*u+sign);
                V p=surface(q,u*tau,t+.001f);
                return Vertex(p,fabric.tint(man?1.115f:.94f),Q{u*311,t*length*l2,man?2.f:1.f,0});
            },true);
            for(float t:{0.f,1.f}){
                g.tube(48,8,[&](float u){
                    float q=roll-length*(1-t)+.018f*sinf(tau*u+sign);
                    return four(surface(q,u*tau,.007f),3.55f*w);
                },fabric.tint(man?1.15f:1));
            }
            // Soft gathered return at the rolled sleeve. No hollow gap to skin.
            g.patch(42,8,[&](float u,float t){
                float q=roll+.018f*sinf(tau*u+sign);
                V p=surface(q,u*tau,0);
                return Vertex(mix(p,section(q).o,t*.55f),fabric.tint(1-.46f*t),Q{u*311,40*t,0,0});
            },true);
            g.tube(27,32,[&](float t){
                float q=mix(roll-.24f,1.025f,t);
                float r=(42.f-17.4f*ss(.21f,.96f,q)+2.3f*bell((q-.33f)/.21f))*thick;
                return four(b0+(c-b0)*q,r);
            },Paint(face.complexion,SKIN,.55f),side,.92f);
        }
    }
    void hand(int i){
        Frame wrist=b[i?WRIST_R:WRIST_L];
        const auto& digits=pose.finger[i];
        float k=who==FELIX?1.085f:kid?.695f:elder?1.15f:1;
        V center=(digits[1][0].xyz+digits[2][0].xyz)*.5f;
        V forward=unit(center-wrist.o);
        Frame palm=Frame::look(wrist.o,forward,wrist.y);
        Paint skin(face.complexion,SKIN,.57f);
        g.patch(46,31,[&](float u,float t){
            float a=u*tau;
            float s=sinf(a),c=cosf(a);
            float rx=(24.f+10.6f*ss(.1f,.57f,t)-3*ss(.8f,1,t))*k;
            float ry=(21.f-5.75f*ss(.09f,.51f,t)+.43f*sinf(a*3))*k;
            float round=1.f-.61f*ss(.89f,1,t);
            float z=mix(-14*k,len(center-wrist.o)+6*k,t);
            V p=palm.at({rx*s*round,ry*c*round-2*k*sq(s),z});
            return Vertex(p,skin,Q{u*161,z,0,0});
        },true,-1);
        // Thenar mound into the thumb root.
        {
            Scope local(g,palm);
            V thumb=palm.local(digits[4][1].xyz);
            g.oval({thumb.x*.53f,-7*k,31*k},V{18,15.3f,28}*k,skin);
            g.oval({0,0,-2},{24.35f*k,23.25f*k,26*k},skin);
        }
        for(int j=0;j<5;j++){
            auto& finger=digits[j];
            V d=unit(finger[3].xyz-finger[2].xyz);
            V right=unit(cross(wrist.y,unit(finger[1].xyz-finger[0].xyz)),wrist.x);
            V dorsal=unit(cross(d,right),wrist.y);
            if(j==4)dorsal=unit(wrist.x*(i?1.f:-1.f)+.4f*wrist.y);
            vector<Q> pts;
            V start=finger[0].xyz;
            pts.push_back(four(mix(wrist.o,start,.64f),finger[0].w*1.35f));
            for(int l=0;l<4;l++){
                Q pt=finger[l];
                pt.w*=l==0?1.15f:l==3?1.18f:1.10f;
                pts.push_back(pt);
            }
            pts.push_back(four(finger[3].xyz+d*(finger[3].w*.72f),finger[3].w*.74f));
            pts.push_back(four(finger[3].xyz+d*(finger[3].w*1.05f),.08f));
            g.tube(28,12,[&](float t){auto a=spline(pts,t);a.w*=1+.034f*cosf(t*6*tau);return a;},skin,wrist.y,.96f);
            float r=finger[3].w;
            Frame nail=Frame::look(finger[3].xyz-d*(.63f*r),d,dorsal);
            Scope local(g,nail);
            g.oval({0,1.06f*r,0},{.69f*r,.125f*r,1.01f*r},Paint(mix(face.complexion,rgb(0xffc6a8),.34f),LIP,.42f),16,8);
        }
    }
    void lowerBody(){
        {
            Scope hips(g,b[HIPS]);
            g.oval({0,7,0},{156*w,100*k,109*w},trousers,42,21);
        }
        for(int i=0;i<2;i++){
            int leg=i?THIGH_R:THIGH_L;
            limb(b[leg].o,b[leg+1].o,b[leg+2].o,i?-1:1,false);
            Scope foot(g,b[leg+2]);
            g.oval({0,-26,33},{46*w,43*k,103*k},Paint(0x34363a,JERSEY),34,16);
            g.oval({0,-60,32},{48*w,13*k,108*k},Paint(0x876a53),34,12);
        }
    }
    void build(bool full=true){
        if(full)lowerBody();
        neck();tops();
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;
            limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);
            hand(i);
        }
        Scope skull(g,head);
        face.build(g);Groom(face,g,pose.lagX,pose.lagY).build();
    }
};
} // namespace jf
