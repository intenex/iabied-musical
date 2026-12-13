#pragma once
#include "grip.hpp"

namespace jf {
// Timing notes use seconds on the original 30 fps book audio. Each accent
// changes the pose only. The phoneme channels keep their original clock.
inline Frame blend(Frame a,Frame b,float t){
    if(t<=0)return a;
    if(t>=1)return b;
    V d=unit(mix(a.z,b.z,t),a.z),y=unit(mix(a.y,b.y,t),a.y);
    return Frame::look(mix(a.o,b.o,t),d,y);
}
inline void turnBody(Pose &p,float angle){
    V o=p.bone[HIPS].o;
    Frame pivot=Frame{o}.turn(Y,angle).offset(-o);
    for(auto& joint:p.bone)joint=pivot*joint;
    for(auto& hand:p.finger)for(auto& finger:hand)for(auto& q:finger)
        q.xyz=pivot.at(q.xyz);
}
inline void beat(Action& a,const string& id){
    float t=a.time;
    auto& j=a.actor[JUNE];auto& f=a.actor[FELIX];
    placeHands(a,id.substr(0,2));
    auto aim=[&](Role who,V target,float yaw,float pitch,float amount,float eyes,float roll=0){
        if(!a.actor[who].visible)return;
        Pose& actor=a.actor[who];
        Frame& h=actor.bone[HEAD];
        V to=unit(target-a.mark(who));
        auto want=Frame::look(h.o,to).turn(Y,yaw).turn(X,pitch).turn(Z,roll);
        h=blend(h,want,amount);
        V gaze=unit(target-a.eyes(who));
        actor.e.gazeX=mix(actor.e.gazeX,.337f*tanhf(dot(gaze,h.x)*3.5f),eyes);
        actor.e.gazeY=mix(actor.e.gazeY,.285f*tanhf(dot(gaze,h.y)*3.6f),eyes);
    };
    if(id=="00"||id=="01"){
        const bool intro=id=="00";
        float time=intro?t-10.622f:t;
        auto& paper=a.prop[LETTER].model;
        // Ease the page toward the lens, pivoting about the fingers.
        float present=ss(2.34f,-.41f,time);
        V at={75,35,0};
        Frame original=paper;
        paper=paper.offset(at).turn(X,.434f*present).turn(Y,.32f*present).offset(-at);
        if(present>0){
            auto rotate=[&](V v){return paper.dir(V{dot(v,original.x),dot(v,original.y),dot(v,original.z)});};
            auto& wrist=f.bone[WRIST_R];
            V old=wrist.o;
            wrist={paper.at(original.local(old)),rotate(wrist.x),rotate(wrist.y),rotate(wrist.z)};
            f.bone[ELBOW_R].o+=(wrist.o-old)*.33f;
            for(auto& finger:f.finger[1])for(auto& joint:finger)joint.xyz=paper.at(original.local(joint.xyz));
        }
        if(time<28.42f){
            // On the reading hand the thumb opposes the middle finger.
            for(int k=0;k<5;k++)for(int part=1;part<4;part++){
                auto& q=f.finger[1][k][part];
                V p=paper.local(q.xyz);
                if(p.y<0||p.y>136||fabsf(p.x)>106)continue;
                float target=(k==4?1:-1)*q.w*(part==1?1.34f:1.04f);
                p.z=mix(p.z,target,ss(0,15,p.y)*ss(28.43f,28.1f,time)*.91f);
                q.xyz=paper.at(p);
            }
        }
        auto line=paper.at({-26+16*sinf(t*4),180+14*cosf(t*2),1});
        float read=ss(2.41f,1.48f,time);
        if(read>0){
            float lookUp=ss(-1.09f,-.41f,time);
            aim(FELIX,line,.054f,-.082f-.131f*lookUp,read,read,-.036f);
            f.e.smile=mix(f.e.smile,.44f+.09f*sinf(t*1.92f),ss(.73f,.13f,time));
            f.e.cheek=mix(f.e.cheek,.18f,read);
            f.e.inner=mix(f.e.inner,.32f+.35f*lookUp,read);
            f.e.blink=std::max(f.e.blink,bump(-1.39f,-1.33f,-1.29f,-1.17f,time));
        }
        if(!intro){
            float news=bump(13.92f,14.55f,17.56f,18.22f,t);
            float seek=bump(13.85f,14.04f,17.62f,17.92f,t);
            aim(FELIX,a.eyes(JUNE),.136f,.076f+.046f*bell((t-16.18f)/.24f),
                news*.946f,seek,-.048f+.088f*ss(15.9f,16.98f,t));
            f.e.wide=sat(f.e.wide+.34f*news);
            f.e.blink=std::max(f.e.blink,bump(13.89f,13.969f,13.99f,14.112f,t));
            float cheer=bump(18.87f,19.49f,21.7f,22.5f,t);
            f.e.smile=sat(f.e.smile+.068f*cheer);
            float sigh=bump(5.23f,5.72f,7.22f,8.74f,t);
            j.e.droop+=.22f*sigh;
            j.e.inner+=.25f*sigh;
            j.e.smile*=1-.55f*sigh;
            float brave=bump(21.72f,22.62f,23.3f,24.16f,t);
            j.e.inner+=.38f*brave;
            j.e.smile+=.24f*brave;j.e.frown*=1-.64f*brave;
            j.e.wry+=.083f*brave;
            float resolve=bump(69.f,71.67f,76.21f,77.38f,t);
            j.e.knit+=.65f*resolve;j.e.frown+=.19f*resolve;
            j.e.outer*=1-.58f*resolve;j.e.inner*=1-.45f*resolve;
            j.e.gazeX+=.052f*resolve;
            j.e.squint+=.145f*resolve;
            j.bone[HEAD]=j.bone[HEAD].turn(X,.038f*resolve);
            // The news catches up with him as he sees the box. Hold the
            // first laugh back. It costs June an effort, then it vanishes.
            float box=bump(28.52f,29.59f,30.27f,30.9f,t);
            aim(FELIX,a.prop[BOX].model.at({0,242,0}),.07f,-.157f,.7f*box,.88f*box);
            float caught=bump(30.49f,30.84f,31.88f,32.52f,t);
            j.e.smile*=1-.71f*caught;
            j.e.frown+=.165f*caught;
            j.e.inner+=.116f*caught;
            j.e.cheek*=1-.64f*caught;
            j.e.wry-=.108f*caught;
            j.e.squint*=1-.46f*caught;
            float please=bump(74.34f,75.54f,76.36f,77.21f,t);
            j.e.knit*=1-.69f*please;
            j.e.inner+=.49f*please;
            j.e.droop+=.12f*please;
            j.e.press+=.13f*please;
            j.e.frown*=1-.38f*please;
            float stunned=bump(28.9f,29.74f,34.23f,36.85f,t);
            f.e.smile*=1-.93f*stunned;f.e.wide+=.22f*stunned;
            f.e.cheek*=1-.93f*stunned;f.e.squint*=1-.66f*stunned;
        }
    }
    if(id=="06"||id.rfind("06~",0)==0){
        float awareness=id=="06"?bump(1.31f,2.44f,7.39f,8.86f,t):1;
        aim(FELIX,a.eyes(JUNE),.168f,.026f,.82f*awareness,.89f*awareness,.032f);
        aim(JUNE,a.eyes(FELIX),-.168f,.041f,.34f*awareness,.49f*awareness);
    }
    if(id=="14"){
        float leave=ss(13.26f,12.68f,t);
        float serve=leave*ss(1.3f,2.45f,t);
        aim(FELIX,a.eyes(JUNE),-.18f,.074f,.94f*leave,.95f*leave);
        aim(JUNE,a.eyes(FELIX),.24f,-.065f,.87f*serve,.88f*serve,-.045f);
    }
    if(id.rfind("18",0)==0){
        // The talk across the room is played along the window axis. June
        // turns her chair. Felix looks back over his shoulder, then turns.
        if(j.visible){
            turnBody(j,.74f);
            a.chair[0].z+=.74f;
        }
        float turn=id=="18"?ss(52.87f,50.97f,t):1;
        if(f.visible)turnBody(f,-.68f*turn);
        aim(JUNE,a.eyes(FELIX),-.18f,.05f,.53f,.78f);
        aim(FELIX,a.eyes(JUNE),.28f,-.067f,.48f*turn,.82f*turn);
    }
    if(id=="19"&&t>58&&a.actor[ADA].visible){
        float eyes=ss(59.81f,60.12f,t),head=ss(59.84f,60.84f,t);
        aim(FELIX,a.eyes(ADA),-.145f,-.041f,.94f*head,eyes,-.033f);
        f.e.smile+=.31f*head;f.e.cheek+=.17f*head;
        auto& kid=a.actor[ADA];
        kid.e.blink=std::max(kid.e.blink,bump(60.73f,60.855f,60.96f,61.23f,t));
        kid.e.droop+=.27f; kid.e.inner+=.21f;
        aim(ADA,a.eyes(FELIX),-.19f,.01f,.85f*ss(60.86f,61.46f,t),ss(60.76f,61.09f,t),.074f);
    }
}
inline void rehearse(Take& take){
    for(auto& a:take.frames)beat(a,take.id);
    // Convolve joints and their props in the same frame of reference.
    // The head has a little more inertia. Eye and lip controls are already
    // temporally resolved and do not pass through this low-pass filter.
    auto raw=take.frames;
    int n=int(raw.size());
    for(int i=0;i<n;i++){
        Action& frame=take.frames[i];
        auto sample=[&](int k)->const Action&{return raw[std::clamp(i+k,0,n-1)];};
        auto smoothBasis=[&](auto read,float inv){
            V p{},d{},up{};float w=0;
            for(int k=-6;k<=6;k++){
                float f=bell(k*inv);
                auto b=read(sample(k));
                w+=f;p+=b.o*f;d+=b.z*f;up+=b.y*f;
            }
            return Frame::look(p/w,unit(d),unit(up));
        };
        for(int j=0;j<4;j++){
            auto& pose=frame.actor[j];if(!pose.visible)continue;
            auto src=[&](const Action& a)->const Pose&{return a.actor[j].visible?a.actor[j]:raw[i].actor[j];};
            // Preserve the individual asymmetry and saccades in the source
            // performance. Broad strokes are scaled for these smaller orbits.
            auto& e=pose.e;
            e.gazeX=.285f*tanhf(e.gazeX/.321f);
            e.gazeY=.264f*tanhf(e.gazeY/.30f);
            e.inner=1.13f*tanhf(e.inner/1.18f);
            e.outer=1.16f*tanhf(e.outer/1.16f);
            e.knit=.94f*tanhf(e.knit/.89f);
            e.droop=sat(e.droop+.038f);
            e.wide*=.84f;
            e.smile=1.034f*tanhf(e.smile/1.08f);
            e.frown=.76f*tanhf(e.frown/.83f);
            e.cheek=sat(.72f*e.cheek+.54f*e.smile);
            e.squint*=.79f;
            float jerk=len(src(sample(3)).bone[HEAD].z-src(sample(-3)).bone[HEAD].z);
            for(int b=0;b<JOINTS;b++){
                float inv=b==HEAD?.47f-.21f*ss(.32f,1.34f,jerk):.634f;
                pose.bone[b]=smoothBasis([&](const Action& a){return src(a).bone[b];},inv);
            }
            for(int h=0;h<2;h++)for(int k=0;k<5;k++)for(int l=0;l<4;l++){
                Q sum{};float w=0;
                for(int t=-4;t<=4;t++){float f=bell(t*.634f);w+=f;sum+=src(sample(t)).finger[h][k][l]*f;}
                pose.finger[h][k][l]=sum/w;
            }
        }
        for(int j=0;j<COUNT;j++)if(frame.prop[j].visible){
            frame.prop[j].model=smoothBasis([&](const Action& a){
                return a.prop[j].visible?a.prop[j].model:raw[i].prop[j].model;
            },.634f);
        }
    }
}
} // namespace jf
