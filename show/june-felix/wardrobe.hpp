#pragma once
#include "groom.hpp"
#include "craft.hpp"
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
        outer(elder?0x742d39:man?0x506983:kid?0xd29334:0xbfae98,elder?VELVET:man?DENIM:KNIT,.78f),
        tee(elder?0x91887e:man?0xc28841:kid?0xacc4ba:0x403735,JERSEY,.78f),
        trousers(elder?0x6c6971:man?0x2c2b34:kid?0x283353:0x2a2a35,elder?JERSEY:DENIM,.76f) {
        k=len(b[NECK].o-chest.o)/156.2f;
        w=len(b[UPPER_L].o-b[UPPER_R].o)/334.f;
        V knee=unit(b[KNEE_L].o+b[KNEE_R].o-b[THIGH_L].o-b[THIGH_R].o);
        fold=ss(.43f,.95f,dot(knee,b[HIPS].z));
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
            float r=(elder?65:kid?49:man?53.43f:46.35f)+5*ss(.55f,1,t);
            float flare=ss(.58f,.09f,t)*(man?4.74f:2.34f);
            r+=flare*sq(s);
            float muscle=3.42f*bell((fabsf(s)-(.36f+.52f*t))/.157f)*ss(.06f,.39f,t)*ss(-.05f,.5f,c);
            float throat=(man?2.7f:.87f)*bell(s/.27f,(t-.46f)/.148f)*sat(c);
            pos+=fwd*(throat*w);
            pos+=w*((r+muscle)*s*side+(r+muscle+3)*c*fwd);
            pos=mix(low,pos,1-powf(1-t,4.1f));
            float tendon=bell((fabsf(s)-(.36f+.52f*t))/.18f)*ss(0,.34f,t)*ss(0,.57f,c);
            float shadow=1.f-.232f*ss(.15f,.71f,t)+.036f*tendon-.044f*bell((fabsf(s)-.52f)/.19f,(t-.19f)/.122f);
            shadow*=.79f+.21f*ss(0,.18f,t);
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
        float top=jacket?169-27*scoop:159-(man?43:56)*scoop;
        if(jacket&&!elder&&!kid)top=man?163-29*scoop:158-43*scoop;
        float bottom=jacket?(man?-319.f:-364.f):-305.f;
        // As the thigh swings up, the front hem bunches at the lap.
        // Carry the fold around the side but leave the tail long.
        float tuck=ss(-.124f,.58f,ca)*fold;
        float y=mix(bottom,top,t)+tuck*(-bottom-169)*ss(.621f,-.094f,t);
        static constexpr P chestW[]={{-370,177},{-310,168},{-246,159},{-170,148},{-90,147},{-16,157},{51,169},{83,172},{105,163},{125,142},{148,106},{164,75},{174,61}};
        static constexpr P chestD[]={{-370,127},{-298,121},{-235,114},{-175,105},{-90,103},{-12,112},{38,108},{95,94},{133,79},{160,66},{173,54}};
        float rx=profile(chestW,y),rz=profile(chestD,y);
        float outerR=jacket?(elder?16:man?11:17):0;
        float h=ss(.70f,.97f,t);
        float fat=elder?65*bell((y+96)/185.f)+21*ss(154,106,y):0;
        float crease=(3.1f*sinf(7*a+.019f*y)+1.65f*sinf(13*a-.011f*y)+1.7f*sinf(21*a+.006f*y))*(1-h);
        crease+=bell((y+172+33*sa)/82)*(3.1f*sinf(y*.086f+3*sa)+1.3f*sinf(y*.14f+sa));
        // Long drag folds at the placket, compressive folds above the
        // belt and a softer return under the arm.
        float seam=fabsf(atan2f(sa,ca));
        float bunched=bell((y+146+28*sa)/88);
        crease+=bunched*(1+1.46f*fold)*(1.98f*sinf(y*.128f+sa*4.74f)+1.67f*sinf(y*.06f-sa*3));
        crease+=ss(.08f,.41f,t)*ss(1,.81f,t)*(2.97f*bell((seam-.62f+.079f*sinf(y*.028f))/.147f)
               -2.75f*bell((seam-.81f+.068f*sinf(y*.026f))/.092f));
        float underarm=bell((seam-1.36f)/.42f,(y+4)/75.f);
        crease+=underarm*(2.74f*sinf(.084f*y+ca*7)+1.08f*sinf(.115f*y+ca*8.6f));
        if(jacket&&!elder&&!kid){
            // Gravity pulls the front panels straight at the placket.
            // Underarm wrinkles radiate from the moving deltoid and a
            // diagonal pair curls out above the belt when seated.
            float sign=sa<0?-1.f:1.f;
            V elbow=chest.local(b[sign>0?ELBOW_L:ELBOW_R].o);
            float lift=ss(-148,128,elbow.y);
            float diagonal=y+35-(seam-.73f)*(95+21*lift);
            float strength=ss(.25f,.81f,seam)*ss(1.84f,1.35f,seam);
            crease+=strength*(1.72f+2.1f*lift)*(bell(diagonal/21.f)-1.32f*bell((diagonal+23)/13.f)+.94f*bell((diagonal+42)/12.f));
            float pull=seam-.49f-.179f*lift-.077f*sinf(.013f*y+sign);
            crease+=ss(115,62,y)*ss(-191,-81,y)*
                (2.26f*bell(pull/.087f)-1.96f*bell((pull-.085f)/.072f));
            float tension=bell((seam-.98f)/.46f,(y-78)/52);
            crease+=tension*(1.94f*sinf(a*17.1f+.05f*y)+.72f*sinf(30.2f*a-.028f*y));
        }
        float pad=outerR+offset+crease*(jacket?1.12f:.52f);
        pad+=tuck*7.f*ss(.42f,0,t);
        // Drop the shoulder into the sleeve, then fold inward into the collar.
        float neck=ss(jacket?.885f:.86f,1,t);
        float shoulder=bell((t-.883f)/.056f)*sq(sa);
        rx=mix(rx+(jacket?4.f:1.f)*shoulder, (elder?72.f:man?64.f:59.f)+(jacket?(man?7.f:5.f):0.f),neck);
        rz=mix(rz,63+12*front+(jacket?4:0),neck);
        if(!elder&&!kid){
            if(jacket){
                rx-=neck*(man?9.1f:4.9f);
                rz-=neck*(10.8f-2*front);
                pad-=neck*(man?6.3f:9.53f);
            }else{
                rx-=neck*4.8f;
                rz-=neck*5.86f;
            }
        }
        if(!jacket)pad-=9*shoulder;
        else {
            // The material is held under the collar bone, then softens
            // into a dropped shoulder seam rather than a straight yoke.
            y-=6*shoulder;
            pad+=1.6f*bell((fabsf(sa)-.62f)/.13f)*ss(.53,.76,t);
            pad-=1.96f*bell((fabsf(sa)-.74f)/.065f)*ss(.53,.76,t);
        }
        float c0=1+.029f*front*ss(.73f,.94f,t);
        V p={(rx+pad+fat*.5f)*sa*w,y*k,(rz+pad+fat)*ca*c0*w};
        p.z+=w*(8*bell((y-33)/104)+(!man&&!kid?11.f*bell((fabsf(sa)-.42f)/.43f,(y-2)/67)*front:0));
        if(jacket)p.y+=k*((2.2f*sinf(3*a)+4.1f*sa+5.4f*sinf(7*a)*ss(.55f,0,t))*(1-neck));
        V lo=b[HIPS].at(p+Y*(255.6f*k));
        float transfer=ss(-290,-44,y);
        V world=mix(lo,chest.at(p),transfer);
        // A rigid rotation at each cross-section retains the width of the
        // waist as the rib cage twists above a seated pelvis.
        if(dot(b[HIPS].z,chest.z)<.987f&&transfer>0&&transfer<1){
            Frame hips=b[HIPS].offset(Y*(255.6f*k));
            float angle=atan2f(dot(hips.x,chest.z),dot(hips.z,chest.z));
            float strength=ss(.987f,.91f,dot(hips.z,chest.z));
            Frame turn=hips.turn(Y,angle*transfer);
            Frame spun=hips.turn(Y,angle);
            V aligned=mix(turn.dir(p),chest.dir(p)-spun.dir(p)+turn.dir(p),transfer);
            world=mix(world,mix(hips.o,chest.o,transfer)+aligned,strength);
        }
        if(jacket){
            float fit=ss(.45f,.88f,fabsf(sa))*ss(.61f,.83f,t)*ss(1,.91f,t);
            V shoulderPos=b[sa>0?UPPER_L:UPPER_R].o;
            V diff=shoulderPos-chest.at(V{(sa>0?1.f:-1.f)*165.f*w,92*k,0});
            world+=diff*fit*.61f;
        }
        return world;
    }
    float edge(float t,float s)const{
        float curl=.018f*sinf(6*t+s)+.014f*sinf(14*t-s);
        if(elder)return .11f+.28f*ss(.43f,.92f,t);
        if(kid)return .458f+.11f*(1-t)+curl+.388f*ss(.842f,1.016f,t);
        // The horizontal radius falls quickly at the clavicle. Following
        // the same angle up the shirt would pull the band sideways and
        // make the collar flare out as the actor takes a breath.
        static constexpr P shirt[]={{.74f,.342f},{.8f,.33f},{.86f,.312f},{.9f,.298f},{.92f,.323f},
            {.94f,.389f},{.96f,.487f},{.98f,.60f},{1,.647f}};
        static constexpr P knit[]={{.74f,.501f},{.80f,.485f},{.86f,.464f},{.9f,.444f},{.92f,.459f},
            {.94f,.514f},{.96f,.653f},{.98f,.852f},{1,.966f}};
        float upper=man?profile(shirt,t):profile(knit,t);
        float lower=man?.276f+curl+.077f*ss(.33f,.85f,t):.483f+.082f*(1-t)+curl;
        return mix(lower,upper+.043f*s*ss(.74f,1,t),ss(.67f,.82f,t));
    }
    void tops(){
        g.patch(98,54,[&](float u,float t){
            float a=(u-.5f)*tau;
            return Vertex(trunk(a,t,0),tee,Q{a*128,t*441,0,0});
        },true);
        g.tube(88,8,[&](float u){
            return four(trunk((u-.5f)*tau,.014f,0),1.58f);
        },tee.tint(.874f));
        // Rolled jersey tape on the crew neck, including the shadow of the seam.
        g.patch(124,9,[&](float u,float v){
            float a=(u-.5f)*tau;
            return Vertex(trunk(a,.966f+.034f*v,0,.8f+1.3f*sinf(pi*v)),
                tee.tint(.84f+.19f*sinf(pi*v)),Q{a*74,v*17,1,0});
        },true);
        g.tube(112,7,[&](float t){return four(trunk((t-.5f)*tau,.967f,0,1.17f),.76f);},tee.tint(.76f));
        g.tube(128,9,[&](float t){return four(trunk((t-.5f)*tau,.999f,0,-1.5f),3.72f);},tee.tint(.88f));
        if(elder){bathrobe();return;}
        g.patch(136,72,[&](float u,float t){
            float a=mix(edge(t,1),tau-edge(t,-1),u);
            return Vertex(trunk(a,t,1),outer,Q{a*152,t*481,0,0});
        });
        for(float s:{-1.f,1.f}){
            float band=man?.14f:kid?.256f:.316f;
            auto trim=[&](float u,float t,float more){
                float a=s*(edge(t,s)+(u-.21f)*band*(1+.42f*ss(.83f,1,t)));
                return trunk(a,t,1,more+2.33f+sinf(pi*u)*(man?1.64f:3.24f));
            };
            g.patch(12,96,[&](float u,float t){
                float shade=.967f+.059f*sinf(pi*u)-.11f*bell((u-.947f)/.065f);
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
            if(!kid)yoke(s);
        }
    }
    void bathrobe(){
        auto wine=Paint(0x652433,VELVET,.88f),velour=Paint(0x621f2c,JERSEY,.8f);
        auto welting=Paint(0x8d4b4b,JERSEY,.74f);
        auto seam=[&](float t,float sign){
            return -.46f+.067f*sinf(2.6f*t+sign*.67f)+1.169f*ss(.29f,1.08f,t);
        };
        auto drape=[&](float a,float t,float pad){
            float squeeze=12.5f*bell((t-.243f)/.081f);
            float below=sat(-t/.601f);
            float split=ss(.28f,.71f,cosf(a));
            float shift=ss(.42f,.11f,fabsf(atan2f(sinf(a),cosf(a))));
            float overlap=split*(6.2f*(a<pi?1:-1)+shift)*ss(.79f,.48f,t);
            V p=trunk(a,std::max(t,0.f),1,pad+overlap-squeeze);
            V delta=unit(b[KNEE_L].o-b[THIGH_L].o)+unit(b[KNEE_R].o-b[THIGH_R].o);
            V lower=unit(mix(-b[HIPS].y,unit(delta),.31f));
            float wave=15*sinf(7*a-1.53f*below)+8*cosf(11*a+3.12f*below);
            p+=(lower*(307+5*sinf(6*a))+b[HIPS].dir({(36+wave)*sinf(a),0,(33+wave)*cosf(a)}))*below;
            return p;
        };
        g.patch(142,112,[&](float u,float v){
            float t=mix(-.601f,1.f,v);
            float a=mix(seam(t,1),tau-seam(t,-1),u);
            return Vertex(drape(a,t,0),outer,Q{a*196,475*t,0,0});
        });
        for(float s:{-1.f,1.f}){
            auto front=[&](float t,float v){
                float a=(s>0?0:tau)+s*(seam(t,s)+(.15f+.168f*ss(.23f,.71f,t))*(v-.13f));
                float roll=6.74f+8.5f*sinf(v*pi)+5.3f*ss(.66f,1,t);
                V p=drape(a,t,roll);
                return p+chest.y*(11*ss(.87,1,t));
            };
            g.patch(12,112,[&](float u,float v){
                float t=mix(-.601f,1.f,v);
                return Vertex(front(t,u),velour.tint(1+.147f*sinf(u*pi)),Q{u*61,t*482,1,0});
            },false,s);
            for(float edge:{0.f,1.f}){
                g.tube(118,8,[&](float t){return four(front(mix(-.601f,1.f,t),edge),edge?2.61f:4.67f);},edge?welting:velour);
            }
            // Two loose patch pockets sit below the knot on the side seams.
            g.patch(22,20,[&](float u,float t){
                float angle=(s>0?0:tau)+s*(.711f+.634f*u);
                float v=t*.309f-.317f;
                return Vertex(drape(angle,v,3+6*sinf(u*pi)*t),wine,Q{136*u,159*t,0,0});
            },false,s);
            g.tube(30,9,[&](float u){
                float a=(s>0?0:tau)+s*(.711f+.634f*u);
                return four(drape(a,-.008f,4+6*sinf(pi*u)),4.39f);
            },velour);
        }
        // Rolled shawl collar behind the neck.
        g.tube(84,17,[&](float u){
            float a=mix(.682f,tau-.682f,u);
            return four(drape(a,.99f,6.f)+chest.y*8,13.51f+4.3f*sinf(u*pi));
        },velour,chest.y,1.34f);
        // A continuous flannel sash, a flat half-knot and two unequal ends.
        auto sash=[&](float a,float v){
            return drape(a,.228f+v*.115f+.019f*sinf(2*a),17.63f+2.75f*sinf(v*pi));
        };
        g.patch(138,17,[&](float u,float v){
            return Vertex(sash(u*tau,v),velour.tint(.97f+.082f*sinf(12*v)),Q{u*1260,v*52,0,0});
        },true);
        for(float t:{0.f,1.f})g.tube(144,10,[&](float u){return four(sash(tau*u,t),3.23f);},welting);
        V at=sash(.175f,.48f);
        Scope local(g,Frame::look(at,chest.z+.17f*chest.x,chest.y));
        for(float s:{-1.f,1.f}){
            g.curve({Q{0,2,12,19},Q{s*28,-13,21,22},Q{s*41,-63,16,25},
                     Q{s*43+pose.lagX*1.2f,-127,17,23},Q{s*45+pose.lagX*2,-188+s*44+pose.lagY,6,22}},
                    velour.tint(1.1f),40,17,Z,.297f);
        }
        g.oval({0,0,18},{35,24,23},velour,40,18);
        g.curve({Q{-22,20,14,15},Q{-10,11,31,18},Q{2,-13,38,17},Q{14,-23,21,16}},wine,22,13,Z,.7f);
    }
    void collar(float s){
        // Fit the stand to the neckline, then fold a single pointed
        // leaf back over the placket. The stand fills in the inside
        // of the roll when the camera looks down over a shoulder.
        auto point=[&](float u,float v,float extra=0.f){
            float front=ss(.34f,0,u);
            static constexpr P hem[]={{0,.852f},{.031f,.893f},{.066f,.916f},{.117f,.93f},
                {.196f,.94f},{.31f,.942f},{.53f,.943f},{1,.95f}};
            float bottom=profile(hem,u)-.003f*s*front;
            float t=mix(.999f,bottom,v);
            float angle=mix(edge(1,s)-.034f,.43f+.006f*s,v);
            float inner=edge(t,s)+.115f*v+.014f*s*v;
            angle=mix(angle,inner,1-ss(.036f,.31f,u));
            float a=s*mix(angle,pi,u);
            float fold=4.33f+3.99f*sinf(pi*v)+extra;
            V p=trunk(a,t,1,fold);
            V above=chest.y*(k*(8.3f-7.1f*front)*(1-v));
            V turn=chest.z*(front*w*(2.83f+1.16f*sinf(pi*v)));
            return p+above+turn;
        };
        g.patch(78,25,[&](float u,float v){
            V p=point(u,v);
            float wash=.92f+.163f*ss(.016f,.36f,v)+.069f*ss(.85f,1,v);
            return Vertex(p,outer.tint(wash),Q{u*253,v*66,0,0});
        },false,-s);
        g.patch(81,10,[&](float u,float v){
            float a=mix(edge(1,s),pi,u)*s;
            V base=trunk(a,.973f,0,-1.8f);
            V p=mix(point(u,0),base,v);
            return Vertex(p,outer.tint(.91f-.43f*v),Q{u*197,v*46,0,0});
        },false,s);
        for(float v:{0.f,1.f})g.tube(96,9,[&](float u){
            return four(point(u,v,-.58f),v>0?1.79f:2.41f);
        },outer.tint(v>0?1.14f:.96f));
        g.tube(34,7,[&](float v){return four(point(0,v,-.63f),1.87f);},outer.tint(1.067f));
        auto thread=Paint(0xaea18c);
        for(int j=0;j<58;j++){
            float u0=(j+.21f)/58.f,u1=(j+.74f)/58.f;
            g.rod(point(u0,.918f,.35f),point(u1,.918f,.35f),.28f,thread,4);
        }
        for(int j=0;j<14;j++)
            g.rod(point(.018f,j/15.f,.53f),point(.018f,(j+.62f)/15,.53f),.27f,thread,5);
    }
    void yoke(float s){
        // Flat-felled shoulder seam from the neck to the armscye.
        auto join=[&](float u,float bias){
            float a=s*(1.613f+.039f*sinf(pi*u)+bias);
            float t=mix(.977f,.911f,u);
            return trunk(a,t,1,.74f);
        };
        g.tube(25,7,[&](float u){return four(join(u,0),(.46f+.51f*sinf(u*pi))*(man?1:1.6f));},outer.tint(.943f));
        if(man)for(int i=0;i<15;i++){
            float u=i/15.f;
            g.rod(join(u,.027f),join(u+.037f,.027f),.29f,outer.tint(1.48f),4);
        }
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
        if(arm)a-=sign*chest.x*((elder||kid?20:19)*w)+chest.y*((elder||kid?30:44)*k);
        const V upper=unit(b0-a),lower=unit(c-b0);
        const float l1=len(b0-a),l2=len(c-b0);
        const float roll=arm?(elder?.855f:kid?.824f:man?.271f:.546f):1.f;
        const float cap=arm?62.f:77.f;
        float thick=w*(arm?(elder?1.147f:man?.938f:.951f):.981f);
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
            float fold=loose*bell((q-.014f)/.52f);
            float phi=pos*wave+1.5f*sinf(a+sign)+1.17f*sinf(2*a+.008f*pos);
            float rumple=fold*(3.6f*sinf(phi)+1.47f*sinf(phi*2.03f)+1.44f*sinf(2.68f*phi));
            float r;
            if(arm)r=69.f-14.5f*ss(-.99f,-.26f,q)+2.f*bell(q/.36f)-13*ss(.01f,.62f,q);
            else r=78-24*ss(-1,0,q)+4.f*bell((q-.34f)/.24f)-14.f*ss(.49f,.91f,q);
            float dome=q<-1?root(1-sq((q+1)/(1+start))):1;
            float sag=arm?3.14f*bell((q+.44f+.12f*cosf(2*a))/.083f):1.76f*bell((q-.82f)/.075f);
            float drag=2.11f*sinf(6*a+q*2)+1.42f*sinf(4*a+q*3)+1.06f*sinf(8*a-q);
            r+=rumple+(sag+drag)*ss(-1.12f,-.7f,q);
            if(!arm)r-=7.15f*ss(-.53f,-.97f,q);
            if(arm&&!kid&&!elder){
                float bend=1-dot(upper,lower);
                float crown=ss(-.31f,-.82f,q);
                r+=crown*(1.64f*sinf(4*a+q)+1.03f*sinf(8*a-q))*ss(start,-1.f,q);
                float pull=(q+.384f+.147f*sinf(a+.346f*sign));
                r+=.64f*(1+1.21f*bend)*(2.83f*bell(pull/.065f)-1.93f*bell((pull+.065f)/.04f));
            }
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
            float length=elder?.172f:kid?.18f:man?.21f:.28f;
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
        }
    }
    void hand(int i){
        Frame wrist=b[i?WRIST_R:WRIST_L];
        const auto& digits=pose.finger[i];
        float k=who==FELIX?1.085f:kid?.695f:elder?1.15f:1;
        V elbow=b[i?ELBOW_R:ELBOW_L].o;
        V center=(digits[1][0].xyz+digits[2][0].xyz)*.5f;
        V forward=unit(center-wrist.o);
        Frame palm=Frame::look(wrist.o,forward,wrist.y);
        Paint skin(face.complexion,SKIN,.57f);
        // A single sweep from under the rolled cuff through the heel
        // of the hand. Parallel transport through the wrist keeps the
        // palm flat and the forearm round without a spherical junction.
        V fore=unit(wrist.o-elbow);
        float length=len(wrist.o-elbow);
        float reach=len(center-wrist.o);
        float sleeve=elder?.855f:kid?.824f:man?.271f:.546f;
        float from=-length*(1.173f-sleeve),to=reach+8*k;
        float radius=std::min(32*k,.55f*reach);
        float thumb=dot(palm.x,digits[4][1].xyz-center)<0?-1.f:1.f;
        float arc=acosf(std::clamp(dot(forward,fore),-1.f,1.f));
        V axis=unit(cross(forward,fore),palm.x);
        float width=w*(elder?1.147f:man?.938f:.951f);
        g.patch(52,61,[&](float u,float t){
            float d=mix(from,to,t),a=tau*u;
            float s=sinf(a),c=cosf(a);
            float q=1+d/length;
            float curl=ramp(-radius,radius,d);
            float cross=ss(-radius,radius,d);
            V point;
            if(d< -radius)point=wrist.o+fore*d;
            else if(d>radius)point=wrist.o+forward*d;
            else point=wrist.o+radius*(forward*sq(curl)-fore*sq(1-curl));
            V side=rot(palm.x,axis,arc*(1-cross));
            V up=rot(palm.y,axis,arc*(1-cross));
            float foreRadius=(42.f-17.4f*ss(.21f,.96f,q)+2.3f*bell((q-.33f)/.21f))*width;
            float ulnar=1.58f*bell((d/k+9)/8,(s+thumb)/.39f);
            float thenar=5.27f*bell((d/k-29)/17,(s-.71f*thumb)/.42f);
            float narrow=ss(reach-10*k,to,d);
            float palmW=k*(23.55f+11.73f*ss(0,43*k,d)-6.37f*narrow);
            float palmH=k*(21.35f-6.47f*ss(0,35*k,d)-5.13f*narrow);
            float rx=mix(foreRadius,palmW,cross)+k*ulnar;
            float ry=mix(foreRadius*.925f,palmH,cross);
            float tendon=ss(-.1f,.46f,c)*ss(-34*k,16*k,d);
            float ridge=.57f*cosf(s*11.72f+.19f)*tendon;
            float skinside=ss(.32f,-.63f,c);
            float fold=.45f*skinside*bell((d/k-2.16f*s)/1.31f);
            float flesh=2.08f*sq(s)*cross+thenar*(.6f+.4f*skinside);
            V p=point+side*(rx*s)+up*((ry+k*(ridge-fold))*c-k*flesh);
            V col=face.complexion*(1-.084f*fold);
            col*=1+V{.089f,.027f,.048f}*cross*skinside;
            col*=1+V{.004f,-.054f,-.04f}*ss(reach*.45f,to,d);
            return Vertex(p,Paint(col,SKIN,.59f),Q{u*160,d,0,0});
        },true,-1);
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
                pt.w*=l==0?1.08f:l==3?1.058f:1.044f;
                pts.push_back(pt);
            }
            pts.push_back(four(finger[3].xyz+d*(finger[3].w*.72f),finger[3].w*.74f));
            pts.push_back(four(finger[3].xyz+d*(finger[3].w*1.05f),.08f));
            g.tube(36,14,[&](float t){
                auto a=spline(pts,t);
                float knuckle=.079f*bell((t-.34f)/.062f)+.047f*bell((t-.49f)/.054f);
                a.w*=1+knuckle+.016f*cosf(t*6*tau);
                return a;
            },skin.tint(.991f),wrist.y,.946f);
            float r=finger[3].w;
            Frame nail=Frame::look(finger[3].xyz-d*(.63f*r),d,dorsal);
            Scope local(g,nail);
            auto plate=mix(face.complexion,rgb(0xfec4ad),.416f);
            g.patch(16,13,[&](float u,float t){
                float x=2*u-1;
                float y=1.045f-.172f*x*x-.078f*sq(t*2-1);
                float z=mix(-.87f+.27f*sq(x),.93f-.24f*sq(x),t);
                V tint=mix(plate,rgb(0xf7dfc7),.31f*ss(.78f,.89f,t));
                return Vertex(V{x*.64f,y,z}*r,Paint(tint,LIP,.445f));
            },false,-1);
        }
    }
    void schoolbag(){
        // The upper seam is fixed at the shoulder. Let the body of the
        // bag lag a little on each step while the straps remain grippable.
        Scope frame(g,chest);
        Craft kit(g);
        Paint canvas(0x307976,CLOTH,.78f),piping(0x214d58,CLOTH,.76f);
        Paint lining(0x55a9a1,CLOTH,.82f),pull(0xe46d53,JERSEY,.76f);
        V bag={pose.lagX*.825f,-50+pose.lagY*.73f,-126};
        {
            Scope pack(g,Frame{bag}.turn(Z,pose.lagX*.012f));
            kit.box({0,0,0},{262,329,143},57,canvas,5);
            kit.box({0,-123,1},{248,94,134},41,piping,4);
            kit.box({0,-65,-63},{228,144,71},31,lining,4);
            kit.box({0,-25,-99},{178,5,4},2,piping,2);
            kit.box({62,-38,-102},{9,28,4},2,pull,2);
            g.curve({Q{-39,148,0,7},Q{-29,191,1,7},Q{22,194,0,7},Q{38,144,0,7}},piping,30,10,Y,.57f);
            for(float side:{-1.f,1.f}){
                g.curve({Q{side*127,-95,0,2},Q{side*131,52,0,3},Q{side*113,141,0,3},
                        Q{side*66,164,0,3},Q{0,165,0,3}},piping,35,9);
                kit.box({side*123,-82,3},{38,122,96},17,lining,3);
                kit.band({side*120,-33,3},24,2.3f,canvas,32,7);
            }
            kit.cylinder({119,-26,2},19.5f,106,kit.coral,32);
            kit.cylinder({119,31,2},17,13,kit.white,26);
            kit.cylinder({119,41,2},7,6,kit.ink,18);
        }
        for(float s:{-1.f,1.f}){
            vector<Q> strap={four(bag+V{s*91,-107,48},14),Q{s*118,-144,-12,12},
                Q{s*97,-117,56,12},Q{s*78,-74,74,16},Q{s*68,-28,84,17},Q{s*65,34,85,17},
                Q{s*69,81,62,17},Q{s*72,108,13,17},Q{s*76,99,-42,17},four(bag+V{79*s,119,51},18)};
            g.tube(62,14,[&](float t){return spline(strap,t);},canvas,Z,.328f);
            for(float edge:{-1.f,1.f})g.tube(53,7,[&](float t){
                Q p=spline(strap,.16f+.84f*t);
                return four(p.xyz+X*(edge*p.w*.92f),1.7f);
            },lining);
            {
                Scope buckle(g,Frame{{s*74,-51,82}}.turn(Z,s*.142f));
                kit.box({},{38,21,13},4,piping,2);
                kit.box({0,0,6},{29,7,4},1.6f,lining);
                kit.box({0,-25,-1},{22,42,4},1.5f,piping);
                kit.box({0,-42,2},{23,8,6},2.5f,pull);
            }
        }
        // A small embroidered sun on the left strap echoes her drawing.
        for(int j=0;j<8;j++){
            float a=j*tau/8;
            V n=X*cosf(a)+Y*sinf(a),center={66,63,80};
            g.rod(center+n*5,center+n*10,1.45f,kit.ochre,6);
        }
        g.oval({66,63,81},{6.3f,6.1f,2.74f},kit.ochre,26,11);
    }
    void lowerBody(){
        {
            Scope hips(g,b[HIPS]);
            g.oval({0,4,0},{143*w,96*k,93*w},trousers,54,29);
        }
        for(int i=0;i<2;i++){
            int leg=i?THIGH_R:THIGH_L;
            limb(b[leg].o,b[leg+1].o,b[leg+2].o,i?-1:1,false);
            Scope foot(g,b[leg+2]);
            if(elder){
                Paint suede(0x683e2f,VELVET,.84f);
                g.oval({0,-48,33},{56,25,116},suede,36,16);
                g.oval({0,-34,63},{58,39,88},suede.tint(1.13f),36,16);
                g.oval({0,-72,28},{57,11,119},Paint(0x3e2925),38,14);
                g.curve({Q{-46,-51,19,8},Q{-49,-26,17,9},Q{-22,-8,17,8},
                         Q{22,-8,17,8},Q{49,-26,17,9},Q{46,-51,19,8}},Paint(0xd1b78c,KNIT),32,12);
                continue;
            }
            if(kid){
                Paint shoe(0xcd5a44,CLOTH,.77f);
                g.oval({0,-20,20},{36,31,78},shoe,36,16);
                g.oval({0,-47,21},{39,11,82},Paint(0xeddbc4),38,14);
                g.oval({0,-30,74},{33,16,28},Paint(0xeddbc4),28,14);
                for(int j=0;j<4;j++)g.rod({-21,-.53f*j*j,16.f+10*j},{21,-.53f*j*j,16.f+10*j},1.9f,tee);
                continue;
            }
            g.oval({0,-26,33},{46*w,43*k,103*k},Paint(0x34363a,JERSEY),34,16);
            g.oval({0,-60,32},{48*w,13*k,108*k},Paint(0x876a53),34,12);
        }
    }
    void build(bool full=true){
        if(full)lowerBody();
        neck();tops();
        if(kid)schoolbag();
        for(int i=0;i<2;i++){
            int arm=i?UPPER_R:UPPER_L;
            limb(b[arm].o,b[arm+1].o,b[arm+2].o,i?-1:1,true);
            hand(i);
        }
        Scope skull(g,head);
        face.build(g);Groom(face,g,pose.fringe,pose.knot).build();
    }
};
} // namespace jf
