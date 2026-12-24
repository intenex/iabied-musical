#pragma once
#include "farewell.hpp"
#include "gait.hpp"
#include "chairs.hpp"
#include <bit>
#include "grip.hpp"
#include "teatime.hpp"
#include "sight.hpp"
#include "messages.hpp"
#include "dessert.hpp"
#include "quiz.hpp"
#include "letter.hpp"
#include "handles.hpp"
#include "supper.hpp"
#include "steps.hpp"
#include "pivots.hpp"
#include "counterpoint.hpp"
#include "pointing.hpp"
#include "rhythm.hpp"
#include "phrasing.hpp"
#include "exchanges.hpp"
#include "diction.hpp"
#include "belongings.hpp"
#include "desktop.hpp"
#include "at-table.hpp"
#include "stride.hpp"
#include "clearance.hpp"
#include "satchel.hpp"
#include "strokes.hpp"
#include "room.hpp"
#include "finger-motion.hpp"
#include "intent.hpp"
#include "solids.hpp"
#include "laid.hpp"
#include "hang.hpp"

namespace jf {
// Timing notes use seconds on the original 30 fps book audio. Each accent
// changes the pose only. The phoneme channels keep their original clock.
inline Frame blend(Frame a,Frame b,float t){
    if(t<=0)return a;
    if(t>=1)return b;
    V d=unit(mix(a.z,b.z,t),a.z),y=unit(mix(a.y,b.y,t),a.y);
    return Frame::look(mix(a.o,b.o,t),d,y);
}
// Scene 18: how far Felix stands turned from the window toward June, radians. Less than this and he talks
// to her for a minute with his chin on his shoulder.
constexpr float SIDE_ON=1.36f;
inline void turnBody(Pose &p,float angle){
    V o=p.bone[HIPS].o;
    Frame pivot=Frame{o}.turn(Y,angle).offset(-o);
    for(auto& joint:p.bone)joint=pivot*joint;
    for(auto& hand:p.finger)for(auto& finger:hand)for(auto& q:finger)
        q.xyz=pivot.at(q.xyz);
}
inline void upperBody(Pose& p,float amount){
    V o=p.bone[HIPS].o;
    Frame pivot=Frame{o}.turn(Y,amount).offset(-o);
    for(int i=SPINE;i<=WRIST_R;i++)p.bone[i]=pivot*p.bone[i];
    for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)q.xyz=pivot.at(q.xyz);
}
template<class Aim>
inline void windowTalk(Action& a,Aim aim){
    auto& j=a.actor[JUNE];auto& f=a.actor[FELIX];
    if(!j.visible||!f.visible||!a.prop[LAPTOP].visible)return;
    float t=a.time;
    float i=t*30;
    if(t<7){
        // “You can't stop technology.” He glances down at the very
        // machine on her table, then looks her in the eye on “you'd
        // need every country”. Let his shoulder follow the turn.
        float out=bump(52,62,99,110,i);
        float glance=bump(51,67,105,121,i);
        float back=bump(108,124,161,192,i);
        upperBody(f,-.287f*glance-.106f*back);
        V computer=a.prop[LAPTOP].model.at({-86,132,-151});
        aim(FELIX,computer,.192f,-.06f,.91f*glance,.976f*out,.036f*glance);
        aim(FELIX,a.eyes(JUNE),.205f,-.064f,.61f*back,.93f*back,.049f*back);
        f.e.droop+=.137f*glance;
        f.e.knit+=.15f*glance;
        f.e.arch-=.162f*back;
        f.e.inner+=.133f*bell((i-136)/6.4f);
    }
    if(t>26&&t<33){
        // “A stadium.” Look down at the laptop through
        // the blink. Come back to Felix on “thousands” and stay with
        // him while the hand describes just how few factories.
        float read=bump(822,846,870,896,i);
        float glance=bump(821,835,868,893,i);
        float answer=bump(871,897,945,972,i);
        float eyes=bump(883,894,950,970,i);
        float chips=bell((i-917)/5.71f);
        V figure=a.prop[LAPTOP].model.at({-122,170,-162});
        aim(JUNE,figure,.216f,-.148f,.97f*read,glance,-.056f*read);
        aim(JUNE,a.eyes(FELIX),-.245f,.078f+.036f*chips,answer,.98f*eyes,.057f*answer);
        j.e.squint+=.137f*read;
        j.e.inner*=1-.29f*read;
        j.e.knit+=.106f*chips;
        j.e.arch+=.126f*answer;
    }
}
inline void readOffer(Action& a){
    // Two-hand hold for the quotation. The left hand approaches the free
    // corner while we are still with June and releases on "I'd be building".
    float t=a.time;
    float hold=bump(7.55f,8.89f,16.91f,18.44f,t);
    if(hold<=0)return;
    auto& f=a.actor[FELIX];
    Frame& paper=a.prop[LETTER].model;
    Frame body=f.bone[CHEST],old=paper;
    float open=ss(13.81f,14.86f,t);
    float bob=3.48f*sinf(t*3.66f)+1.4f*sinf(t*6.21f);
    V base=V{-37-14*open,-28-22*open+bob,289+14*open};
    auto target=body*Frame::look(base,V{.127f+.041f*open,.683f+.139f*open,-1})
        .turn(Z,-.047f+.023f*sinf(t*2.01f)+.052f*open);
    paper=blend(paper,target,hold);
    for(int side=0;side<2;side++){
        float s=side?1:-1;
        int upper=side?UPPER_R:UPPER_L;
        Frame& fore=f.bone[upper+1];Frame& wrist=f.bone[upper+2];
        V shoulder=f.bone[upper].o;
        float l1=len(fore.o-shoulder),l2=len(wrist.o-fore.o);
        float close=side?hold:bump(8.13f,9.24f,15.68f,16.43f,t);
        if(side){
            // Keep the original hand attached to its corner as the page
            // moves to the centre of his chest.
            auto rotate=[&](V v){return paper.dir(V{dot(v,old.x),dot(v,old.y),dot(v,old.z)});};
            wrist={paper.at(old.local(wrist.o)),rotate(wrist.x),rotate(wrist.y),rotate(wrist.z)};
            for(auto& digit:f.finger[side])for(auto& q:digit)q.xyz=paper.at(old.local(q.xyz));
        }
        if(close<=0)continue;
        float y=16;
        Grip grip(f,paper,side,{});
        grip.amount=close;
        grip.carry({s*163,y,40},Frame::look({},V{-.76f*s,.285f,-.56f},V{.45f*s,0,-1}));
        for(int j=0;j<4;j++){
            float h=y+33.59f-17.92f*j;
            float shortfall=j==3?27.f:j==2?8.f:j==1?-3.46f:1.f;
            float drop=(1.f-j)*1.65f;
            float bow=j==3?5.12f:j==2?2.01f:j==1?.23f:2;
            grip.bend(j,{s*(129+.37f*shortfall),h,-12.7f},
                {s*(97+.61f*shortfall),h+6.7f+drop,-13.62f-bow},
                {s*(76+.78f*shortfall),h+9.65f+1.58f*drop,-9.68f-.65f*bow},
                {s*(59+shortfall),h+12.61f+2.04f*drop,-6.67f-(j==3?1.09f:0.f)});
        }
        grip.bend(4,{s*133,y+14,32},{s*114,y+22,23},{s*89,y+42,14.7f},{s*74,y+53,10.28f});
        // Spread the fingers before the other edge enters the pinch.
        // The first knuckle leads, the thumb waits on the near face.
        if(!side){
            float clear=bump(8.416f,8.786f,8.914f,9.219f,t);
            for(int j=0;j<4;j++)for(int k=0;k<4;k++)
                f.finger[0][j][k].xyz-=paper.z*((3+2.64f*k+(j?0:4.4f))*clear);
        }
        // Rotate the elbow around the shoulder-to-wrist axis, retaining
        // the two original arm lengths and a little soft tissue slack.
        V reach=wrist.o-shoulder;
        V axis=unit(reach);
        float d=std::clamp(len(reach),fabsf(l1-l2)+.1f,l1+l2-.1f);
        float along=(sq(l1)-sq(l2)+sq(d))/(2*d);
        V anchor=shoulder+axis*along;
        V pole=mix(fore.o-anchor,body.dir({-s*74,-165,0}),close);
        V elbow=anchor+unit(pole-axis*dot(axis,pole))*root(sq(l1)-sq(along));
        fore.o=mix(fore.o,elbow,ss(0,.45f,close));
    }
}
// Lead with the wrist, flatten the fingers over the webbing, then
// curl around its edge. Carry the knuckles in the moving palm's frame
// through the lift. A straight tween collapses them during the roll.
inline void takeStrap(Pose& kid,int i,float u,float open){
    if(u<=0)return;
    float s=i?-1.f:1.f;
    Frame c=kid.bone[CHEST];
    auto& wrist=kid.bone[i?WRIST_R:WRIST_L];
    float h=i?-1.6f:19.f;
    auto end=Frame::look(c.at({s*106,h-17,107}),c.dir({-s*.926f,.31f,-.08f}),c.z);
    auto through=Frame::look({},c.dir({s*.09f,.48f,1}),c.dir({s*.69f,.17f,.81f}));
    auto rotate=[](Frame b){return simd_quaternion(simd_matrix(b.x,b.y,b.z));};
    auto q0=rotate(wrist),q1=rotate(through),q2=rotate(end);
    auto q=simd_slerp(simd_slerp(q0,q1,u),simd_slerp(q1,q2,u),u);
    V arc=c.dir({s*20,13,53})*(4*u*(1-u));
    auto center=mix(wrist.o,end.o,u)+arc;
    Frame start=wrist;
    wrist=Frame{center,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
    for(int k=0;k<5;k++)for(int part=0;part<4;part++){
        auto& joint=kid.finger[i][k][part];
        float offset=18.f-11.6f*k;
        float y=h+offset;
        if(k==4)y=h+5+5*part;
        auto strap=Satchel::front(y);
        // Approach the near side, pass the piping, then tuck the
        // tip behind the webbing. The thumb opposes from outside.
        float x[4]={2.f,-18.8f,-22.91f,-17.31f},z[4]={19,13.f,2,-11.24f};
        if(k==3){x[0]+=.33f;x[1]-=1.9f;x[2]-=.86f;}
        if(k==4){
            x[0]=32;x[1]=26.51f;x[2]=17;x[3]=6;
            z[0]=8;z[1]=-1;z[2]=-14.4f;z[3]=-20;
        }
        float hold=x[part];
        if(k==4){
            const float unwrap[4]={6,10,18,29};
            hold+=open*unwrap[part];
        }else{
            const float unwrap[4]={2,4.6f,6.3f,14.3f};
            hold-=open*unwrap[part];
        }
        V p={s*(strap.x+hold),y,strap.z+z[part]};
        float close=ss(.331f+.064f*part,.962f+.012f*part,u);
        auto relative=mix(start.local(joint.xyz),end.local(c.at(p)),close);
        if(k<4)relative.y+=part*4.13f*bell((u-.613f)/.18f)*ss(1,.89f,u);
        joint.xyz=wrist.at(relative);
    }
}
// Carry the index and middle pads with the closed lid as she steps
// through the door, then let the hand fall before finding the strap.
inline void drowsy(Action& a){
    float t=a.time;
    float u=bump(59.16f,59.596f,59.831f,60.29f,t);
    if(!u)return;
    auto& kid=a.actor[ADA];
    auto b=kid.bone[HEAD];
    auto skull=kid.skull(ADA);
    Gesture hand(kid,1);
    float stroke=sinf((t-59.66f)*22.5f);
    auto goal=Frame::look(skull.at({-82.9f+stroke*3.7f,-54.2f+stroke*1.8f,109.49f+.323f*stroke}),
                          b.dir({.684f,.74f,-.198f}),b.dir({-.65f,.65f,1}));
    hand.solve(goal,u,b.dir({-.758f,-1,.42f}));
}
// The arm swings up from the last step, brushes the closed lid, then
// drops only as far as the schoolbag. Plot the path on the moving torso
// so turning her head does not pull the reaching hand through her face.
inline void wake(Take& take){
    if(take.id!="19"||take.frames.size()<=1828)return;
    for(auto& a:take.frames){
        drowsy(a);
        auto& kid=a.actor[ADA];
        kid.e.blink=std::max(kid.e.blink,bump(59.241f,59.37f,60.042f,60.227f,a.time));
    }
    auto arc=[&](int start,int end,bool rise){
        const auto& from=take.at(start).actor[ADA];
        const auto& to=take.at(end).actor[ADA];
        auto relative=[](Frame c,Frame w){
            return Frame::look(c.local(w.o),c.local(c.o+w.z),c.local(c.o+w.y));
        };
        Frame a=relative(from.bone[CHEST],from.bone[WRIST_R]);
        Frame b=relative(to.bone[CHEST],to.bone[WRIST_R]);
        for(int i=start+1;i<end;i++){
            auto& p=take.frames[i].actor[ADA];
            float t=float(i-start)/(end-start);
            float w=ss(0,1,t);
            float bow=4*w*(1-w);
            Frame c=p.bone[CHEST];
            Frame local=shortTurn(a,b,w+(rise?.062f:-.046f)*bow);
            local.o=mix(a.o,b.o,w)+(rise?V{-27,5,64}:V{-15,-41,54})*bow;
            auto& hand=p.bone[WRIST_R];
            auto& elbow=p.bone[ELBOW_R];
            float blend=bump(0,.164f,.862f,1,t);
            Frame old=hand;
            hand=shortTurn(old,c*local,blend);
            V pole=mix(from.bone[CHEST].local(from.bone[ELBOW_R].o),
                       to.bone[CHEST].local(to.bone[ELBOW_R].o),w);
            elbow.o=mix(elbow.o,c.at(pole+V{-63,-27,13}*bow),blend);
            for(int j=0;j<5;j++)for(int k=0;k<4;k++){
                auto& q=p.finger[1][j][k];
                V start=from.bone[WRIST_R].local(from.finger[1][j][k].xyz);
                V finish=to.bone[WRIST_R].local(to.finger[1][j][k].xyz);
                float trail=ss(.023f*k,.945f+.014f*k,t);
                V v=mix(start,finish,trail);
                if(j!=4)v.y-=float(k)*(.74f+.63f*j)*bow;
                q.xyz=hand.at(mix(old.local(q.xyz),v,blend));
            }
        }
    };
    arc(1765,1787,true);
    arc(1796,1825,false);
}
inline void beat(Action& a,const string& id){
    float t=a.time;
    auto& j=a.actor[JUNE];auto& f=a.actor[FELIX];
    for(int role=0;role<4;role++)if(a.actor[role].visible)
        for(int h=0;h<2;h++)Gesture(a.actor[role],h).relax(t,Role(role),id);
    // Leave room for the lower corner of the box on its way down.
    if(id=="00"||id.substr(0,2)=="01")a.prop[MUG].model.o.x+=41;
    placeHands(a,id.substr(0,2));
    if(id=="01"||id=="00")liftBox(a,id=="00");
    auto aim=[&](Role who,V target,float yaw,float pitch,float amount,float eyes,float roll=0){
        if(!a.actor[who].visible)return;
        Pose& actor=a.actor[who];
        Frame& h=actor.bone[HEAD];
        V to=unit(target-a.mark(who));
        auto want=Frame::look(h.o,to).turn(Y,yaw).turn(X,pitch).turn(Z,roll);
        h=blend(h,want,amount);
        fixate(actor,target,eyes);
        V gaze=unit(target-a.eyes(who));
        actor.e.gazeX=mix(actor.e.gazeX,.337f*tanhf(dot(gaze,h.x)*3.5f),eyes);
        actor.e.gazeY=mix(actor.e.gazeY,.285f*tanhf(dot(gaze,h.y)*3.6f),eyes);
    };
    letter(a,id,aim);
    messages(a,id,aim);
    dessert(a,id,aim);
    supper(a,id,aim);
    if(id=="08"){
        upperBody(f,-.84f*bump(28.532f,29.411f,30.904f,31.85f,t));
        // Leave room for the bridge of the nose on the way down.
        Gesture(j,0).shift(j.bone[HEAD].z*29*bell((t-25.638f)/.122f));
    }
    counterpoint(a,id,aim);
    if(id=="09"){
        // Clear the lip of the table as he walks around the corner.
        // The elbow lifts a little before the fingers pass over it.
        Gesture(f,1).shift(V{8,63,-4}*bump(3.654f,3.947f,4.006f,4.296f,t),.57f);
    }
    if(id=="09"&&t>26.58f){
        float eyes=bump(27.987f,28.113f,28.634f,28.853f,t);
        aim(JUNE,a.prop[SPOON].model.at({0,24,-36}),.044f,-.16f,.79f*eyes,.967f*eyes,.106f);
        float present=bump(28.644f,29.131f,31.611f,32.157f,t);
        float live=bell((t-29.296f)/.26f);
        aim(JUNE,a.eyes(FELIX),-.284f,-.091f-.132f*live,.81f*present,.778f*present,
            .08f-.188f*bell((t-30.693f)/.38f));
        j.e.inner+=.13f*live;j.e.wide+=.134f*present;
        j.e.outer+=.16f*present;j.e.cheek+=.106f*live;
        microphone(a,false);
        if(t<28.159f)a.shot.end=28.159f;
        else if(t<28.916f)a.shot={INSERT,28.159f,28.916f,-1,-1,SPOON,.29f};
        else if(t<31.67f)a.shot={SINGLE,28.916f,31.67f,JUNE,FELIX,-1,.46f};
        else a.shot.kind=CLOSE;
    }
    if(id=="09b"){
        // The knock has a long pre-roll. The first audible impact is at
        // 1.06 seconds. Catch it with the eyes and cut the laugh short.
        for(Role who:{JUNE,FELIX}){
            auto& actor=a.actor[who];auto& e=actor.e;
            float delay=who==JUNE?0:.058f;
            float u=t-delay;
            float laugh=ss(1.333f,1.107f,u);
            float breath=.5f+.5f*cosf(u*18.383f+(who==JUNE?.8f:0));
            float caught=bump(1.157f,1.428f,1.939f,2.418f,u);
            float worry=ss(1.399f,2.13f,u);
            e.smile=.829f*laugh+.059f*breath*laugh;
            e.cheek=.74f*laugh;
            e.jaw=(.331f+.24f*breath)*laugh+.213f*caught+.118f*worry;
            e.close=.451f*ss(1.89f,2.574f,u);
            e.blink=std::max(.814f*bump(.221f,.344f,.611f,.772f,u),
                       std::max(bump(1.145f,1.24f,1.277f,1.37f,u),bump(3.971f,4.073f,4.105f,4.227f,u)));
            e.squint=.572f*laugh;e.droop*=.166f;
            e.wide=.828f*caught+.404f*worry;
            e.inner=.223f*laugh+.466f*caught+.374f*worry;
            e.outer=.282f*laugh+.28f*caught;
            e.knit=.217f*worry;
            float bounce=5.4f*breath*laugh+9.6f*bell((u-1.363f)/.15f);
            for(auto k:{SPINE,CHEST,NECK,HEAD,CLAV_L,CLAV_R,UPPER_L,UPPER_R})
                actor.bone[k].o.y+=bounce*(k==SPINE?.6f:1);
            auto& head=actor.bone[HEAD];
            float lean=who==JUNE?1:-1;
            head=head.turn(X,(-.164f+.104f*breath)*laugh+.041f*caught).turn(Z,lean*.068f*laugh);
        }
        V door={2265,1389,-637};
        float swing=bump(2.312f,3.361f,3.81f,4.782f,t);
        float look=bump(2.076f,3.19f,3.732f,4.701f,t);
        upperBody(f,1.487f*swing);
        auto& h=f.bone[HEAD];
        float yaw=mix(-1.294f,1.489f,look);
        Frame mark=Frame{h.o}.turn(Y,yaw).turn(X,-.157f*look).turn(Z,-.071f*look);
        h=blend(h,mark,ss(1.532f,2.054f,t));
        fixate(f,a.eyes(JUNE),1);
        fixate(f,door,bump(1.951f,2.431f,3.745f,4.47f,t));
        float turn=bump(1.628f,2.388f,3.834f,4.558f,t);
        aim(JUNE,door,-.034f,.012f,turn,bump(1.499f,1.762f,3.912f,4.178f,t),-.072f);
        aim(JUNE,a.eyes(FELIX),-.058f,-.006f,ss(4.079f,4.52f,t),ss(4.019f,4.264f,t));
        microphone(a,true);
        if(t<1.301f)a.shot={TWO,0,1.301f,-1,-1,-1,.131f};
        else if(t<2.502f)a.shot={CLOSE,1.301f,2.502f,JUNE,FELIX,-1,.72f};
        else if(t<4.211f)a.shot={CLOSE,2.502f,4.211f,FELIX,JUNE,-1,.5f};
        else a.shot={TWO,4.211f,5.9f,-1,-1,-1,.14f};
    }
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
        holdFirstPage(a,time);
        if(!intro){
            readOffer(a);
            // He keeps his right hand on that corner through the
            // little flourish and the drop onto the kitchen table.
            float keep=bump(16.49f,16.92f,28.373f,28.786f,t);
            if(keep>0){
                float letGo=ss(28.187f,28.509f,t);
                float lift=ss(28.362f,28.524f,t);
                auto grip=paper.offset({0,0,86*lift});
                corner(f,grip,1,27-31*letGo,keep,1-letGo,100*letGo,40);
                Gesture(f,1).shift(Y*(47*bump(28.36f,28.521f,28.642f,28.899f,t)));
                // As he slides his grip up, keep the four pads on the back.
                if(t<17)for(int k=0;k<4;k++)for(auto& q:f.finger[1][k]){
                    auto v=grip.local(q.xyz);
                    q.xyz-=grip.z*fmaxf(0,v.z+q.w+.88f)*ss(121,95,v.x);
                }
            }
            // Turn into the pool of light to read. Preserve both grips
            // and rotate the invitation with him. Lead back to June
            // with the eyes at the end of 'Engineer'.
            float spill=.866f*bump(7.951f,9.344f,13.563f,14.88f,t);
            V o=f.bone[HIPS].o;
            upperBody(f,spill);
            paper=Frame{o}.turn(Y,spill).offset(-o)*paper;
        }
        // Carry the same reading motion across the two files. The last
        // overture frame is a fraction of a second before the prologue.
        // Read the name, the first line and the job title. The eyes
        // land on each phrase. Let the head follow only a little of
        // those jumps before the glance up at his sister.
        float first=ss(-.48f,-1.24f,time);
        float sweep=ss(-3.49f,-3.389f,time),returning=ss(-3.119f,-3.016f,time);
        float title=ss(-2.754f,-2.639f,time);
        V phrase={-53+36*sweep-52*returning+43*title,163-11*returning-7*title,1};
        V line=paper.at(mix(V{-26+16*sinf(time*4),180+14*cosf(time*2),1},phrase,first));
        float read=ss(2.41f,1.48f,time);
        if(read>0){
            float lookUp=ss(-1.09f,-.41f,time);
            float caught=ss(-3.23f,-2.497f,time)*first;
            V follow=paper.at({-36+9*ss(-3.38f,-3.08f,time)-14*ss(-3.009f,-2.53f,time),
                               167-11*ss(-3.007f,-2.38f,time),1});
            aim(FELIX,mix(line,follow,first),.054f,-.082f-.131f*lookUp,read,read,-.036f-.025f*caught);
            if(first>0)fixate(f,line,first);
            float grin=mix(.44f+.09f*sinf(time*1.92f),.283f+.244f*caught,first);
            f.e.smile=mix(f.e.smile,grin,ss(.73f,.13f,time));
            f.e.cheek=mix(f.e.cheek,.18f+.094f*caught,read);
            f.e.inner=mix(f.e.inner,.32f+.35f*lookUp+.126f*bell((time+2.947f)/.273f),read);
            f.e.droop+=first*.252f;
            f.e.squint+=first*.154f+.116f*caught;
            f.e.wry+=.094f*caught;
            f.e.blink=fmaxf(f.e.blink,.088f*first+.127f*bell((time+3.074f)/.111f));
            f.e.blink=std::max(f.e.blink,bump(-1.39f,-1.33f,-1.29f,-1.17f,time));
        }
        if(!intro){
            if(t<5.34f){
                // His ears get there first. Catch the right shoulder turn
                // on "Sis!", then pass the moving box behind his eyeline.
                float hear=bump(.219f,.811f,1.951f,2.641f,t);
                float follow=bump(1.876f,2.476f,4.937f,5.34f,t);
                auto& head=f.bone[HEAD];
                Frame up=Frame{head.o}.turn(Y,-2.508f+.057f*sinf(t*4.27f))
                    .turn(X,-.181f-.062f*bell((t-.898f)/.217f)).turn(Z,-.064f);
                f.bone[CHEST]=f.bone[CHEST].turn(Y,-.217f*hear);
                head=blend(head,up,hear);
                fixate(f,V{2044,1390,-823},bump(.139f,.364f,1.641f,2.162f,t));
                aim(FELIX,a.eyes(JUNE),.118f,.047f,.91f*follow,
                    bump(1.812f,2.082f,4.971f,5.34f,t),.034f);
                f.e.blink=std::max(f.e.blink*(1-.89f*bell((t-.871f)/.242f)),
                                   bump(.321f,.398f,.434f,.546f,t));
                f.e.jaw+=.122f*bell((t-1.038f)/.086f);
                f.e.arch+=.176f*hear;
                f.e.smile+=.151f*hear;
                f.e.inner+=.117f*hear;
                f.e.outer+=.185f*hear;
                f.e.wide+=.19f*bell((t-.892f)/.31f);
                float hand=bump(1.646f,2.222f,3.337f,3.979f,t);
                float down=bell((t-2.409f)/.231f)+.731f*bell((t-3.189f)/.215f);
                Gesture(f,0).rest(Frame::look({474,877-76*down,291},
                     V{-.941f,.12f-.18f*down,-.31f}),hand);
                if(t<.46f)a.shot.end=.46f;
                else if(t<2.378f)a.shot={SINGLE,.46f,2.378f,FELIX,JUNE,-1,.26f};
                else a.shot.start=2.378f;
            }
            float quote=bump(8.18f,9.14f,13.87f,14.38f,t);
            // Read in small fixations. The next phrase is already under
            // his eyes before he says it. His chin follows only a fraction
            // of the line, with most of its motion on the change of row.
            float line=ss(10.514f,10.619f,t)+ss(11.962f,12.062f,t);
            float scan=.397f*ss(9.49f,9.571f,t)+.397f*ss(9.949f,10.039f,t)
                +.322f*ss(10.902f,11.001f,t)+.472f*ss(11.391f,11.475f,t)
                +.283f*ss(12.393f,12.49f,t)+.217f*ss(12.811f,12.913f,t)
                +.294f*ss(13.187f,13.278f,t)-.794f*line;
            float nod=ss(10.624f,11.032f,t)+ss(12.006f,12.362f,t);
            float drift=ss(9.392f,10.541f,t)+ss(10.798f,11.86f,t)+ss(12.253f,13.523f,t)-nod;
            V anchor=paper.at({-16+41*drift,213-22*nod,1});
            float tilt=-.139f-.021f*bell((t-13.441f)/.331f);
            aim(FELIX,anchor,.018f,tilt,.967f*quote,0,-.039f+.033f*sinf(t*1.62f));
            fixate(f,paper.at({-53+128*scan,215-22*line,1}),.988f*quote);
            // He's proud of the job description and checking that she's
            // impressed. Save the worry for the box on the table.
            float tick=bell((t-11.13f)/.29f)+.86f*bell((t-12.77f)/.37f);
            f.e.knit*=1-.75f*quote;
            f.e.inner=mix(f.e.inner,.421f+.219f*tick,quote*.83f);
            f.e.outer=mix(f.e.outer,.387f+.164f*tick,quote*.7f);
            f.e.arch+=quote*(.157f-.219f*ss(11.76f,12.32f,t));
            f.e.wide=f.e.wide*(1-.31f*quote)+quote*(.177f+.147f*tick);
            f.e.frown*=1-.84f*quote;
            f.e.smile=sat(f.e.smile+.14f*quote+.067f*tick);
            f.e.wry+=.052f*quote;
            float news=bump(13.92f,14.55f,17.56f,18.22f,t);
            float seek=bump(13.85f,14.04f,17.62f,17.92f,t);
            aim(FELIX,a.eyes(JUNE),.136f,.076f+.046f*bell((t-16.18f)/.24f),
                news*.946f,seek,-.048f+.088f*ss(15.9f,16.98f,t));
            f.e.wide=sat(f.e.wide+.187f*news);
            f.e.frown*=1-.77f*news;
            f.e.smile=sat(f.e.smile+.137f*news);
            f.e.cheek+=.086f*news;
            if(t>13.52f&&t<14.43f)f.e.blink=bump(13.936f,14.014f,14.082f,14.212f,t);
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
            // His laugh used to happen entirely under June's reverse.
            // Cut on the intake, follow his chin up, then unwind the palm
            // as he makes the argument. Leave the plosives in "nobody" alone.
            if(t>=88.021f&&t<92.39f){
                constexpr float in=89.331f;
                if(t<in)a.shot.end=in;
                else a.shot={OVER,in,92.39f,FELIX,JUNE,-1,.34f};
                float ha=bump(89.405f,89.561f,89.641f,89.873f,t);
                float air=bell((t-89.969f)/.122f);
                float grin=bump(89.368f,89.533f,90.052f,90.336f,t);
                f.e.jaw=sat(f.e.jaw+.396f*ha+.109f*air);
                f.e.cheek=sat(f.e.cheek+.12f*ha);
                f.e.smile=sat(f.e.smile+.188f*grin);
                f.e.squint=sat(f.e.squint+.183f*grin);
                f.e.blink=fmaxf(f.e.blink,bump(89.48f,89.566f,89.711f,89.884f,t));
                f.bone[HEAD]=f.bone[HEAD].turn(X,-.056f*air);
                float offer=bump(90.051f,90.645f,91.281f,91.975f,t);
                if(offer>0){
                    auto chest=f.bone[CHEST];
                    auto shoulder=f.bone[UPPER_R].o;
                    float lift=bell((t-90.542f)/.181f)+.61f*bell((t-91.326f)/.16f);
                    float release=ss(90.47f,91.364f,t);
                    V arc=V{-46-38*release,-77+37*lift-38*release,291+48*release};
                    Frame out=Frame::look(shoulder+chest.dir(arc),chest.dir({.356f,.184f+.278f*lift,1}),
                                          chest.dir({-.44f,-1,.32f}));
                    Gesture hand(f,1);
                    hand.solve(out,offer,chest.dir({-.427f,-1,.01f}));
                    for(int d=0;d<4;d++){
                        float x=26.8f-17.81f*d,fan=(1.46f-d)*7,reach=d==3?63:d==1?74:70;
                        float curl=(1-lift)*3+1.92f*d;
                        float shortness=(74-reach)*.73f;
                        hand.shape(d,offer,{x,2,reach},{x+.5f*fan,1-.31f*curl,reach+34-shortness*.5f},
                                   {x+.97f*fan,-5-.93f*curl,reach+56-shortness},
                                   {x+1.11f*fan,-12-1.78f*curl,reach+71-shortness-1.13f*curl});
                    }
                    hand.shape(4,offer,{21,-6,15},{39,-17,36},{56,-17,54},{72,-13,63});
                }
            }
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
        float awareness=id=="06"?bump(1.31f,2.44f,6.36f,6.82f,t):1;
        if(id=="06"){
            upperBody(f,.682f*bump(1.13f,2.16f,3.32f,4.61f,t));
            // Wait for Felix to reach the window. Cut to June just before
            // his gaze goes to the fridge and back to her on the question.
            if(t<1.96f)a.shot={ESTABLISH,0,1.96f,-1,-1,-1,.25f};
            else if(t<6.21f)a.shot={CLOSE,1.96f,6.21f,FELIX,JUNE,-1,.6f};
            else if(t<7.89f)a.shot={SINGLE,6.21f,7.89f,JUNE,FELIX,-1,.25f};
            else if(t<12.77f)a.shot={INSERT,7.89f,12.77f,-1,-1,-1,.35f};
            else if(t<15.51f)a.shot={CLOSE,12.77f,15.51f,JUNE,FELIX,-1,.35f};
            if(t>=36.71f){
                // She finds the one star, and he follows her gaze a beat
                // later. Keep the two eyelines parallel as focus goes out
                // beyond the casement on the last word.
                constexpr V toward={-.093f,.121f,-1};
                float lift=ss(36.77f,37.49f,t);
                float turn=ss(38.42f,39.49f,t);
                upperBody(f,-.686f*turn);
                aim(JUNE,a.eyes(JUNE)+toward*100000,-.038f,.039f,lift,ss(36.74f,37.08f,t),.092f);
                aim(FELIX,a.eyes(FELIX)+toward*100000,.099f,.079f,turn,ss(38.41f,38.93f,t),-.081f);
                j.e.inner+=.23f*lift;
                j.e.frown+=.104f*lift;j.e.cheek*=1-.61f*lift;
                j.e.wide+=.081f*lift;
                j.e.blink=std::max(j.e.blink,bump(36.838f,36.918f,36.962f,37.08f,t));
                f.e.blink=std::max(f.e.blink,bump(38.59f,38.668f,38.707f,38.834f,t));
                if(t<38.437f)a.shot={CLOSE,36.71f,38.437f,JUNE,FELIX,-1,.39f};
                else a.shot={INSERT,38.437f,40.47f,-1,-1,-1,.65f};
            }
        }
        aim(FELIX,a.eyes(JUNE),-.068f,.026f,.87f*awareness,.89f*awareness,.032f);
        aim(JUNE,a.eyes(FELIX),-.168f,.041f,.34f*awareness,.49f*awareness);
    }
    if(id=="10"&&a.actor[OKAFOR].visible){
        auto& o=a.actor[OKAFOR];
        auto body=o.bone[CHEST];
        for(int i=0;i<2;i++){
            int base=i?UPPER_R:UPPER_L;
            V v=body.x*(i?-1:1);
            float hang=ss(264,78,dot(o.bone[base+2].o-o.bone[HIPS].o,body.z));
            V drift=v*(26+49*hang)+body.z*(8+8*hang);
            o.bone[base].o+=v*15;
            o.bone[base+1].o+=v*(27+19*hang);
            o.bone[base+2].o+=drift;
            for(auto& digit:o.finger[i])for(auto& q:digit)q.xyz+=drift;
        }
        float tired=1-ss(11.3f,17.39f,t);
        o.e.droop+=.178f+.324f*tired;
        o.e.frown+=.115f*tired;
        o.e.arch+=.236f*bell((t-10.14f)/.79f);
        float soften=bump(20.4f,22.87f,26.43f,28.16f,t);
        o.e.inner+=.252f*soften;o.e.smile+=.115f*soften;
        aim(OKAFOR,a.eyes(FELIX),.04f,.044f,.38f*soften,.77f*soften,-.065f);
    }
    if(id=="13"||id=="10"){
        bool off=id=="10";
        float press=off?44.75f:4.12f,u=t-press;
        float enter=off?-.606f:-.527f,exit=off?.473f:.509f;
        if(u>=enter&&u<exit)a.shot={SINGLE,press+enter,press+exit,JUNE,FELIX,-1,.14f};
        // The portrait camera aims at the mean position over this
        // shot. Start the shorter interval on frame zero too. Otherwise
        // it frames the entire walk for one frame, then snaps to June.
        else if(u<enter&&(!off||t>41.82f))a.shot.end=press+enter;
        else if(u>=exit&&t<(off?47.54f:6.89f)){
            if(off)a.shot.start=press+exit;
            else a.shot={SINGLE,press+exit,6.89f,JUNE,FELIX,-1,.27f};
        }
        float plate=off?bump(-2.01f,-1.08f,.181f,.721f,u):bump(-2.68f,-1.41f,.134f,.88f,u);
        // Flag the wall with her eyes before reaching for the rocker.
        // Specify the arc through profile. Interpolating opposite vectors
        // would take the long way around once she passes the chair.
        auto& h=j.bone[HEAD];
        float look=ss(-1.51f,-.691f,u);
        float yaw=mix(-1.896f,-1.164f,look);
        float tilt=mix(.16f,.38f,look);
        // Keep speaking across the room as she passes the sideboard.
        // The eyes lead the last turn down to the switch.
        float glance=off?bump(-1.68f,-1.259f,-.899f,-.413f,u):0;
        yaw+=.162f*glance;
        tilt-=.073f*glance;
        float back=ss(.072f,off?.797f:.936f,u);
        if(plate>0){
            Frame reach=Frame{h.o}.turn(Y,yaw).turn(X,tilt).turn(Z,-.052f);
            if(!off){
                float arc=ss(-2.58f,-1.22f,u);
                reach=Frame{h.o}.turn(Y,mix(1.359f,yaw,arc)).turn(X,tilt).turn(Z,-.052f);
                plate=bump(-2.829f,-2.36f,.17f,.88f,u);
            }
            auto out=Frame{h.o}.turn(Y,off?.542f:1.19f).turn(X,.06f).turn(Z,.068f);
            reach=Frame{h.o}.turn(Y,mix(atan2f(reach.z.x,reach.z.z),atan2f(out.z.x,out.z.z),back))
                   .turn(X,mix(tilt,.061f,back)).turn(Z,mix(-.052f,.068f,back));
            h=blend(h,reach,plate);
            aim(JUNE,V{-2069,1110,-119},0,0,0,.93f*bump(-1.91f,-1.25f,.034f,.35f,u));
            j.e.blink=std::max(j.e.blink,bump(.09f,.167f,.211f,.306f,u));
        }
    }
    if(id=="14"){
        float leave=ss(14.28f,13.26f,t);
        float serve=bump(1.23f,2.42f,12.82f,13.92f,t);
        // Felix sits side-on to the table and turns at the waist. June
        // lets go of the kettle, plants her foot and turns to answer.
        turnBody(f,-.494f*leave);
        a.chair[1].z-=.494f*leave;
        upperBody(f,-.54f*leave);
        // The left hand supports the turn at the edge of the table.
        Gesture brace(f,0);
        float plant=bump(7.42f,7.926f,13.38f,14.08f,t);
        brace.rest(Frame::look({516,655,171},V{-.28f,0,-1}),plant);
        float lift=bell((t-13.817f)/.243f);
        brace.shift({44*lift,52*lift,7*lift});
        turnBody(j,.996f*serve);
        upperBody(j,.472f*serve);
        aim(FELIX,a.eyes(JUNE),.182f,.074f,.956f*leave,.95f*leave);
        aim(JUNE,a.eyes(FELIX),-.168f,-.086f,.922f*serve,.9f*serve,-.047f);
    }
    tea(a,id);
    if(id=="15"){
        float move=bump(1.412f,2.16f,2.911f,3.721f,t);
        aim(FELIX,a.prop[KETTLE].model.at({0,233,0}),-.041f,-.151f,.974f*move,
            .96f*bump(1.212f,1.96f,2.83f,3.44f,t));
        if(t>2.51f&&t<3.53f)f.e.blink=bump(3.017f,3.095f,3.14f,3.291f,t);
        // The two-finger count opens from the index. The thumb stays
        // outside the ring finger, then rolls off as his hand drops.
        float count=bump(7.852f,8.139f,8.671f,9.055f,t);
        float open=ss(8.22f,8.908f,t);
        Gesture hand(f,0);
        if(count>0){
            // The folded fingers fan at the knuckles. Carry the bend
            // straight down each ray, keeping the little finger beside
            // the ring finger as they fold in.
            for(int j:{2,3}){
                auto& d=hand.finger[j];
                V a=d[1].xyz-d[0].xyz,b=d[2].xyz-d[1].xyz,c=d[3].xyz-d[2].xyz;
                V along=unit(a),lateral=hand.wrist.x;
                V axis=unit(lateral-along*dot(lateral,along));
                auto curl=[](V a,V b){return atan2f(len(cross(a,b)),dot(a,b));};
                V middle=rot(along,axis,curl(a,b));
                V shift=d[1].xyz+middle*len(b);
                float weight=(j==3?.76f:.51f)*count;
                d[2].xyz=mix(d[2].xyz,shift,weight);
                d[3].xyz=mix(d[3].xyz,shift+rot(middle,axis,curl(b,c))*len(c),weight);
            }
            float clear=bell((t-8.037f)/.087f);
            hand.shape(4,count,{-25,-9-4*clear,12},{-22,-34-7*clear,34},
                       {-8,-54-5*open-9*clear,49},{12-5*open,-58-11*open-12*clear,59+7*open});
        }
    }
    if(id=="16"){
        eyeRub(a,true);
        // June closes her hand as he finishes pointing. Lead with
        // the thumb base so the middle fingertip can pass inside.
        float draw=bump(31.93f,32.26f,32.55f,32.91f,t);
        if(draw>0){
            auto& thumb=j.finger[0][4];
            for(int k=1;k<4;k++)thumb[k].xyz=thumb[0].xyz+
                rot(thumb[k].xyz-thumb[0].xyz,j.bone[WRIST_L].x,.073f*draw);
        }
        float serve=ss(3.35f,2.284f,t);
        V cup=a.prop[MUG2].model.at({0,99,0});
        aim(JUNE,mix(cup,a.prop[KETTLE].model.o,ss(1.74f,2.52f,t)),.084f,-.163f,
            serve*.88f,serve*.94f,.052f);
        // Lift the left hand over the table lip on the way out of the
        // chair, passing inside of the right hand instead of through it.
        float reach=bell((t-9.431f)/.127f);
        Gesture(j,0).shift({0,114*reach,-81*bell((t-9.481f)/.234f)},.54f);

        // "I'm counting her." She breaks eye contact between sentences,
        // gets it back just ahead of her voice and holds the last word.
        float resolve=bump(32.84f,33.274f,35.86f,37.71f,t);
        float look=bump(33.167f,33.391f,33.791f,34.126f,t);
        V target=mix(a.eyes(FELIX),V{-125,785,-47},look);
        aim(JUNE,target,.076f,-.085f-.049f*look,.674f*resolve,
            resolve*.934f,.028f-.069f*look);
        float inhale=bell((t-33.942f)/.277f);
        if(t>33.47f&&t<35.42f)j.e.blink=bump(33.788f,33.88f,33.917f,34.061f,t);
        j.e.wry-=resolve*.019f;
        j.e.knit+=resolve*.136f-.11f*inhale;
        j.e.squint+=resolve*.061f;
        j.e.droop+=look*.091f;
        j.e.press+=look*.243f;
        j.e.arch-=resolve*.071f;
        j.bone[CHEST].o.y+=inhale*3.71f;
        j.bone[HEAD].o.y+=inhale*2.13f;

        // He starts to answer and stops. Let the shoulders follow
        // the downward glance instead of dropping everything on a cut.
        float noReply=bump(35.59f,36.27f,37.41f,38.29f,t);
        float turn=bump(36.163f,36.76f,37.295f,38.07f,t);
        float dart=bump(36.134f,36.307f,37.136f,37.395f,t);
        V avoid=mix(a.eyes(JUNE),V{431,714,141},dart);
        f.bone[HEAD]=f.bone[HEAD].turn(X,.202f*turn).turn(Z,-.047f*turn);
        fixate(f,avoid,bump(35.49f,35.8f,37.66f,38.04f,t));
        f.e.inner+=noReply*.389f;
        f.e.knit+=noReply*.216f;
        f.e.wide-=turn*.064f;
        f.e.droop+=turn*.119f;
        if(t>35.38f&&t<37.74f)f.e.blink=bump(36.17f,36.256f,36.332f,36.482f,t);
        float almost=bell((t-36.048f)/.281f);
        f.e.close*=1-almost;
        f.e.jaw+=almost*.174f;
        f.e.press+=.162f*turn;
        float fall=ss(36.287f,36.965f,t)*ss(38.24f,37.298f,t);
        for(int b:{UPPER_L,UPPER_R,CLAV_L,CLAV_R,HEAD,NECK,CHEST})
            f.bone[b].o.y-=fall*(b==HEAD?11.48f:8.46f);
    }
    if(id.rfind("18",0)==0){
        // The talk across the room is played along the window axis. June
        // turns her chair. Felix looks back over his shoulder, then turns.
        if(j.visible){
            turnBody(j,.74f);
            a.chair[0].z+=.74f;
            if(id=="18~enforce"){
                float drop=ss(18.41f,18.726f,t);
                Gesture(j,1).shift({-97*drop,12*bell((t-18.68f)/.13f),18*drop});
            }
        }
        float turn=id=="18"?ss(52.87f,50.97f,t):1;
        if(f.visible)turnBody(f,-SIDE_ON*turn);
        aim(JUNE,a.eyes(FELIX),-.18f,.05f,.53f,.78f);
        aim(FELIX,a.eyes(JUNE),.28f,-.067f,.48f*turn,.82f*turn);
        if(id=="18")windowTalk(a,aim);
    }
    if(id=="19"&&t>58&&a.actor[ADA].visible){
        // Let the thought land on the daughter. Her silent reaction runs
        // across the pause after "Yeah, bug" and returns to the wide for
        // "It's morning." There is no additional line or change of timing.
        constexpr float in=58.94f,out=61.21f;
        if(t>=in&&t<out)a.shot={SINGLE,in,out,ADA,FELIX,-1,.2f};
        else if(t>=out)a.shot.start=out;
        // June looks back over her left shoulder. Let her upper body follow
        // instead of twisting the head through the forward pose.
        // Push back just as she turns. Keep the chair, the seated
        // weight and the hand landing on her knee together.
        V push=V{-214,0,-79}*ss(1764,1783,30*t);
        for(auto& joint:j.bone)joint.o+=push;
        for(auto& h:j.finger)for(auto& digit:h)for(auto& q:digit)q.xyz+=push;
        a.chair[0].xy+=push.xz;
        float listen=ss(58.47f,59.58f,t);
        float seat=ss(58.87f,59.94f,t);
        turnBody(j,-1.374f*seat);
        float rotate=-.862f*listen;
        upperBody(j,rotate);
        float frame=ss(58.47f,59.61f,t);
        Frame& look=j.bone[HEAD];
        float yaw=mix(1.32f,-1.94f,frame);
        look=blend(look,Frame{look.o}.turn(Y,yaw).turn(X,.05f*frame).turn(Z,-.069f*frame),
                   bump(58.3f,58.54f,59.49f,59.8f,t));
        aim(JUNE,a.eyes(ADA),.187f,.096f,ss(59.32f,59.77f,t),ss(59.32f,59.66f,t),-.092f);
        // A small invitation from the open hand, then let it fall on
        // her knee. Transform the hand and its finger chains as one.
        float ease=ss(60.18f,61.09f,t);
        float settle=ss(61.36f,62.73f,t);
        auto& hand=j.bone[WRIST_L];
        Frame old=hand;
        V to=push+mix(V{-1037,737,201},V{-771,579,361},settle);
        V palm=mix(V{-.29f,-.94f,.15f},V{-.31f,.89f,.41f},settle);
        V forward=mix(V{-.87f,.36f,-.41f},V{-.37f,-.19f,.91f},settle);
        Frame invitation=Frame::look(to,forward,palm);
        hand=blend(old,invitation,ease);
        for(auto& digit:j.finger[0])for(auto& q:digit)q.xyz=hand.at(old.local(q.xyz));
        auto& elbow=j.bone[ELBOW_L];
        elbow.o=mix(elbow.o,push+mix(V{-841,669,240},V{-657,657,199},settle),ease);
        j.e.smile+=.27f*listen;
        if(t>58.11f&&t<58.97f)j.e.blink=bump(58.46f,58.52f,58.58f,58.7f,t);
        float eyes=ss(59.81f,60.12f,t),head=ss(59.84f,60.84f,t);
        aim(FELIX,a.eyes(ADA),-.145f,-.041f,.94f*head,eyes,-.033f);
        f.e.smile+=.31f*head;f.e.cheek+=.17f*head;
        auto& kid=a.actor[ADA];
        kid.e.blink=std::max(kid.e.blink,bump(59.92f,60.035f,60.12f,60.33f,t));
        kid.e.droop+=.34f; kid.e.inner+=.22f;
        kid.e.jaw+=.087f*ss(59.37f,60.03f,t);
        kid.e.smile+=.189f*ss(60.83f,61.84f,t);
        // Stagger the hands, then let the tips find the fabric.
        for(int i:{0,1})takeStrap(kid,i,ss(60.296f+.114f*i,60.984f+.108f*i,t),
                               ss(61.16f,60.947f,t-.114f*i));
        aim(ADA,a.eyes(JUNE),-.033f,.1f,.66f*ss(59.17f,59.8f,t),.79f*ss(59.12f,59.64f,t),-.074f);
        aim(ADA,a.eyes(FELIX),-.19f,.01f,.898f*ss(60.19f,60.84f,t),ss(60.05f,60.26f,t),.074f);
    }
    exchanges(a,id,aim);
}
// Two opposing envelopes in unwrapped angle space preserve the endpoints
// of a fast look without delaying it by the length of a smoothing kernel.
// Track each on-screen interval separately. At 30 fps a 90 degree head turn
// takes at least 12 frames, plus the acceleration and settling frames.
inline void settleTurns(Take& take,int actor){
    const int n=int(take.frames.size());
    const float rate=218*deg/take.fps;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[actor];};
    for(int start=0;start<n;){
        if(!pose(start).visible){++start;continue;}
        int end=start+1;
        while(end<n&&pose(end).visible)++end;
        int count=end-start;
        vector<float> yaw(count),low(count),high(count),left(count),right(count);
        for(int k=0;k<count;k++){
            V z=pose(start+k).bone[HEAD].z;
            float v=atan2f(z.x,z.z);
            if(k)v=yaw[k-1]+remainderf(v-yaw[k-1],tau);
            yaw[k]=v;
            // Anticipate large turns of the chest. Solving the two bounds
            // both ways avoids a telltale speed change at the neck limit.
            V trunk=pose(start+k).bone[CHEST].z;
            float body=v+remainderf(atan2f(trunk.x,trunk.z)-v,tau);
            left[k]=body-71.5f*deg;right[k]=body+71.5f*deg;
            if(k){
                left[k]=fmaxf(left[k],left[k-1]-rate);
                right[k]=fminf(right[k],right[k-1]+rate);
            }
            low[k]=k?fminf(v,low[k-1]+rate):v;
            high[k]=k?fmaxf(v,high[k-1]-rate):v;
        }
        for(int k=count-2;k>=0;k--){
            low[k]=fminf(low[k],low[k+1]+rate);
            high[k]=fmaxf(high[k],high[k+1]-rate);
            left[k]=fmaxf(left[k],left[k+1]-rate);
            right[k]=fminf(right[k],right[k+1]+rate);
        }
        for(int k=0;k<count;k++){
            float sum=0,w=0;
            for(int d=-4;d<=4;d++){
                int l=std::clamp(k+d,0,count-1);
                float f=bell(.57f*d);
                sum+=fmaxf(left[l],fminf(right[l],.5f*(low[l]+high[l])))*f;w+=f;
            }
            auto& h=pose(start+k).bone[HEAD];
            float amount=sum/w-yaw[k];
            h={h.o,rot(h.x,Y,amount),rot(h.y,Y,amount),rot(h.z,Y,amount)};
            V trunk=pose(start+k).bone[CHEST].z;
            float twist=acosf(std::clamp(dot(trunk,h.z),-1.f,1.f));
            if(twist>68*deg){
                float excess=twist-68*deg;
                float correction=excess-9*deg*tanhf(excess/(9*deg));
                V axis=unit(cross(h.z,trunk),Y);
                h={h.o,rot(h.x,axis,correction),rot(h.y,axis,correction),rot(h.z,axis,correction)};
            }
        }
        start=end;
    }
}
// Inertial follow-through for the weight of the bun and the free ends of
// the fringe. Simulate the full take after direction, before any random
// access by the camera. A still requested by frame therefore matches the
// same frame in a continuous render, including when resuming halfway.
struct Spring {
    V last{},velocity{},offset{},slope{};
    bool active=false;
    V follow(V root,float dt,float omega,float damping,float drag,float limit){
        if(!active){last=root;active=true;}
        V next=(root-last)/dt;
        V acceleration=(next-velocity)/dt;
        last=root;velocity=next;
        float step=dt/6;
        for(int i=0;i<6;i++){
            V force=-omega*omega*offset-2*omega*damping*slope-acceleration-drag*velocity;
            slope+=step*force;offset+=step*slope;
        }
        return offset*(limit/sqrtf(sq(limit)+dot(offset,offset)));
    }
};
inline void followThrough(Take& take,int actor){
    Spring curl,top,body,cheek,tail[2],panel[2];
    float dt=1.f/take.fps;
    for(auto& a:take.frames){
        auto& q=a.actor[actor];
        if(!q.visible){
            curl={};top={};body={};cheek={};
            for(int i:{0,1}){tail[i]={};panel[i]={};}
            continue;
        }
        auto& b=q.bone[HEAD];
        auto local=[&](V v){return V{dot(b.x,v),dot(b.y,v),dot(b.z,v)};};
        // Different resonant frequencies give the bun a shorter settling
        // time than the wisps that move just in front of the ears.
        V side=curl.follow(b.at({0,109,89}),dt,19.7f,.483f,1.8f,12.7f);
        V bun=top.follow(b.at({0,245,-41}),dt,29.2f,.52f,1.1f,6.13f);
        V gravity=local(-Y)+Y;
        q.fringe=local(side)*V{.81f,.27f,.67f}+gravity*10.94f;
        q.knot=local(bun)*V{.61f,.48f,.62f}+gravity*2.12f;
        q.fringe.x+=a.window*1.69f*sinf(4.47f*a.time+.63f*actor);
        auto chest=q.bone[CHEST];
        V delta=body.follow(chest.o,dt,21.3f,.65f,1.63f,7.5f);
        q.lagX=dot(delta,chest.x);q.lagY=dot(delta,chest.y);
        // The cheek settles well before the fringe. Keep it submillimetre
        // through speech and allow a little more at a fast stop.
        V drag=cheek.follow(b.at({0,67,96}),dt,55.6f,.692f,.32f,1.46f);
        q.tissue=local(drag)*V{.63f,.84f,.457f};
        auto hips=q.bone[HIPS];
        bool knit=actor==JUNE;
        for(int i:{0,1}){
            float side=i?1:-1;
            // Integrate opposite edges separately. Even a pure turn will
            // drag the trailing hem and lift the leading side of the shirt.
            V lo=hips.at({side*114,-72,82});
            V hi=chest.at({side*72,-33,128});
            V weight=tail[i].follow(lo,dt,knit?14.38f:17.18f,.467f,2.41f,knit?22.48f:17.72f);
            V edge=panel[i].follow(hi,dt,knit?19.51f:23.26f,.588f,1.86f,knit?11.1f:8.89f);
            q.tail[i]={dot(weight,hips.x),dot(weight,hips.y),dot(weight,hips.z)};
            q.panel[i]={dot(edge,chest.x),dot(edge,chest.y),dot(edge,chest.z)};
        }
    }
}
// Overture and Offer meet without a cut. At low speed the two
// independent end filters can move the chin several pixels between the
// files. Settle into the actual rehearsed first pose, in 3D, so new
// camera angles and the two acting exports inherit the same join.
inline void matchCut(Action& a,const Action& start,float w){
    if(w<=0)return;
    if(w>=1){
        float t=a.time;
        a=start;
        a.time=t;
        return;
    }
    for(int i=0;i<COUNT;i++)if(a.prop[i].visible&&start.prop[i].visible)
        a.prop[i].model=shortTurn(a.prop[i].model,start.prop[i].model,w);
    for(Role who:{JUNE,FELIX}){
        Pose& p=a.actor[who];
        const Pose& q=start.actor[who];
        for(int j=0;j<JOINTS;j++)p.bone[j]=shortTurn(p.bone[j],q.bone[j],w);
        for(int h=0;h<2;h++)for(int k=0;k<5;k++)for(int i=0;i<4;i++)
            p.finger[h][k][i]=mix(p.finger[h][k][i],q.finger[h][k][i],w);
        using Controls=std::array<float,sizeof(Expression)/sizeof(float)>;
        auto src=std::bit_cast<Controls>(p.e),dst=std::bit_cast<Controls>(q.e);
        for(size_t j=0;j<src.size();j++)src[j]=mix(src[j],dst[j],w);
        p.e=std::bit_cast<Expression>(src);
        for(auto key:{&Pose::convergence,&Pose::pupil,&Pose::moisture,&Pose::lagX,&Pose::lagY})
            p.*key=mix(p.*key,q.*key,w);
        for(auto key:{&Pose::tissue,&Pose::knot,&Pose::fringe})
            p.*key=mix(p.*key,q.*key,w);
        for(int k=0;k<2;k++){
            p.tail[k]=mix(p.tail[k],q.tail[k],w);
            p.panel[k]=mix(p.panel[k],q.panel[k],w);
        }
    }
}
inline void rehearse(Take& take){
    farewell(take);stepBack(take);standClear(take);roundTheSideboard(take);
    if(!getenv("JF_NO_GAIT"))gait::walk(take); // gait.hpp: every walk across the kitchen
    if(!getenv("JF_NO_CHAIRS"))chairs::upAndDown(take); // chairs.hpp: standing up and sitting down
    if(take.id=="09"){
        // The guide take is already rolling the spoon as she reaches
        // for it. Build the entire lift from its resting frame. Using
        // that animated position twice gives the handle two starts.
        auto rest=take.sec(27.91f).prop[SPOON].model;
        for(auto& a:take.frames)if(a.time>=27.91f)a.prop[SPOON].model=rest;
    }
    phraseBlinks(take,beat);
    for(Role who:{JUNE,FELIX})phraseFace(take,who);
    if(!getenv("JF_NO_INTENT"))intent::intend(take); // acting/NN.cue
    speak(take);
    if(take.id=="10")for(auto& a:take.frames)latch(a);
    reachSwitch(take);
    if(take.id=="14")for(int i:{0,1})
        stepTurn(take,JUNE,i,1.219f,2.457f,i?.319f:0,i?23:17);
    if(take.id!="20")for(Role who:{JUNE,FELIX})weightTransfer(take,who);
    auto touches=tableActing::seat(take);
    // Convolve joints and their props in the same frame of reference.
    // The head has a little more inertia. Eye and lip controls are already
    // temporally resolved and do not pass through this low-pass filter.
    auto raw=take.frames;
    preparePoint(take,raw);
    engineering(take,raw);
    auto pace=swingTimes(raw,take.id);
    int n=int(raw.size());
    struct Hands { HandShape shape[4][2]; };
    vector<Hands> keys(n);
    for(int i=0;i<n;i++)for(int j=0;j<4;j++)if(raw[i].actor[j].visible){
        auto& p=raw[i].actor[j];
        for(int h=0;h<2;h++)keys[i].shape[j][h].read(p.finger[h],p.bone[h?WRIST_R:WRIST_L]);
    }
    for(int i=0;i<n;i++){
        Action& frame=take.frames[i];
        auto sample=[&](int k)->const Action&{return raw[std::clamp(i+k,0,n-1)];};
        auto smoothBasis=[&](auto read,float inv){
            V p{},d{},up{};float w=0;
            int radius=inv>.49f?5:inv>.32f?7:10;
            for(int k=-radius;k<=radius;k++){
                float f=bell(k*inv);
                auto b=read(sample(k));
                w+=f;p+=b.o*f;d+=b.z*f;up+=b.y*f;
            }
            return Frame::look(p/w,unit(d),unit(up));
        };
        auto handRate=[&](int actor,int side){return .634f/(1.f+2.79f*pace[i].mixIn[actor][side]);};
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
                if(b>=SPINE&&b<=UPPER_R)inv=fminf(inv,.634f/(1.f+2.32f*pace[i].turn[j]));
                if(b==ELBOW_L||b==WRIST_L)inv=handRate(j,0);
                if(b==ELBOW_R||b==WRIST_R)inv=handRate(j,1);
                pose.bone[b]=smoothBasis([&](const Action& a){return src(a).bone[b];},inv);
            }
            for(int h=0;h<2;h++){
                HandArc fingers;
                float inv=handRate(j,h);
                int radius=inv>.49f?5:inv>.32f?7:10;
                for(int t=-radius;t<=radius;t++){
                    int k=std::clamp(i+t,0,n-1);
                    if(!raw[k].actor[j].visible)k=i;
                    fingers.add(raw[k].actor[j].finger[h],keys[k].shape[j][h],bell(t*inv));
                }
                fingers.finish(pose,h);
            }
        }
        for(int j=0;j<COUNT;j++)if(frame.prop[j].visible){
            // A rapidly moving prop takes the same kernel as the hand
            // carrying it. Leave items on the table and the static set
            // on their ordinary shutter times.
            float inv=.634f;
            // Felix holds the spoon and carton throughout both cuts.
            // Match each hand through the stop as well. Switching
            // filters there would briefly pull the prop out of his grip.
            if((j==CARTON||j==SPOON)&&take.id.starts_with("05"))
                inv=handRate(FELIX,j==CARTON?1:0);
            else if(len(sample(-1).prop[j].model.o-sample(1).prop[j].model.o)>8){
                float nearest=j==BOX?438:261;
                for(int k=0;k<2;k++)if(frame.actor[k].visible)for(int hand=0;hand<2;hand++){
                    float d=len(raw[i].actor[k].bone[hand?WRIST_R:WRIST_L].o-frame.prop[j].model.o);
                    if(d<nearest){
                        nearest=d;
                        inv=handRate(k,hand);
                    }
                }
            }
            frame.prop[j].model=smoothBasis([&](const Action& a){
                return a.prop[j].visible?a.prop[j].model:raw[i].prop[j].model;
            },inv);
        }
    }
    for(Role who:{JUNE,FELIX})pivotSteps(take,raw,who);
    for(int role=0;role<4;role++){
        for(int i:{0,1})support(take,raw,Role(role),i);
        settleTurns(take,role);followThrough(take,role);
    }
    for(Role r:{JUNE,FELIX,OKAFOR,ADA})sight(take,r);
    desk(take);
    Spring ripple;
    Mesh knuckles;
    for(auto& a:take.frames)for(int j=0;j<2;j++)a.actor[j].seat=a.chair[j];
    vector<float> listening(n);
    for(int i=0;i<n;i++)listening[i]=listen(take.frames[i]);
    easePalms(take);
    steadyLunch(take);
    aroundGlass(take);
    wake(take);
    for(int i=0;i<n;i++){
        auto& a=take.frames[i];
        // The outdoor curtain call has no table setting.
        if(take.id!="20"){
            landPhone(a,take.id);
            carryLunch(a,take.id);
        }
        dessertGrip(a,take.id);
        aroundHandle(a,take.id);
        carrySpoon(a,take.id);
    }
    wristPerformance(take);
    for(auto r:{JUNE,FELIX})for(int h=0;h<2;h++)wrist::decelerate(take,r,h,false);
    for(int i=0;i<n;i++){
        auto& a=take.frames[i];
        rollThumb(a,take.id);
        settleHands(a);
        seatCarton(a,take.id);
        teaContact(a,take.id);
        if(take.id=="17")seatTurn(a);
        seatLetter(a,take.id,knuckles);
        seatTumbler(a,take.id,i);
        seatPhone(a,knuckles);
        if(listening[i]>0)restPads(a.actor[FELIX]);
        chinSeat(a.actor[FELIX],listening[i],knuckles);
        if(take.id=="17")transferLetter(a);
        if(take.id=="18~enforce")leaveKeys(a);
        if(a.prop[TUMBLER].visible){
            // The glass remains upright. The free surface and floating
            // solid can coast independently after the hand has stopped.
            auto& glass=a.prop[TUMBLER].model;
            V lean=ripple.follow(glass.o,1.f/take.fps,20.87f,.163f,.63f,8.2f);
            a.slosh=lean*V{.656f,.374f,.656f};
        }
        // Echo the prologue composition at daybreak, then let the line
        // play on his face. The water has settled, the ice is gone.
        if(take.id=="13"&&a.time>=61.36f&&a.time<62.49f)
            a.shot={INSERT,61.36f,62.49f,-1,-1,TUMBLER,.48f};
    }
    // These cuts stay on the approaching or withdrawing fist. Let the
    // forearm settle before the knuckles take the weight of his head.
    const auto& id=take.id;
    if(id=="07"||id=="09"||id=="12"||id=="13"||id=="14"||
       id=="04~real-case"||id=="11~balance"||id=="17~china")
        easeBrace(take,listening,knuckles);
    wrist::decelerate(take,FELIX,1,false,&knuckles);
    swingClear(take);
    gestureRoom(take);
    for(auto r:{JUNE,FELIX})for(int h=0;h<2;h++)wrist::decelerate(take,r,h,true);
    if(id!="00"&&id!="20")lapSupport(take);
    desk(take,true);
    for(auto role:{JUNE,FELIX})separateHands(take,role);
    pressSwitch(take,knuckles);
    easeElbows(take);
    sleeveArc(take);
    releaseTools(take);
    finishGesture(take);
    for(Role r:{JUNE,FELIX})for(int h=0;h<2;h++)wrist::follow(take,r,h);
    wrist::releaseGlass(take);
    wrist::guideRelease(take);
    balanceDessert(take);
    finishPoint(take);
    if(take.id!="00"&&take.id!="20")
        for(Role r:{JUNE,FELIX})for(int h=0;h<2;h++)
            passKnee(n,[&](int i)->Pose&{return take.frames[i].actor[r];},r,h);
    for(Role r:{JUNE,FELIX})for(int h=0;h<2;h++)
        roomForSleeve(n,[&](int i)->Pose&{return take.frames[i].actor[r];},r,h);
    // Resolve the loaded wrist from the elbow's final position.
    supportKettle(take);
    tableActing::finish(take,touches);
    if(!getenv("JF_NO_LAID")&&id!="20")laid::layDown(take); // laid.hpp: quiet hands lie on the table
    if(!getenv("JF_NO_INTENT")&&id!="20")intent::clearBoard(take);
    if(id!="20")aroundFurniture(take,[&](int who,int h){if(who<2)roomForSleeve(n,[&](int i)->Pose&{return take.frames[i].actor[who];},Role(who),h);});
    if(id!="20"){naturalElbows(take);calmElbows(take);}
    if(id!="20")wrist::finish(take);
    if(id=="10")separateHands(take,FELIX);
    if(id!="20"){calmElbows(take);calmFingers(take);}
    if(!getenv("JF_NO_HANG")&&id!="20")hang::letHang(take); // hang.hpp: idle arms hang
    outOfFrame(take);
    // June argues out of worry, not anger: as her brow gathers, its inner ends rise instead of its tails.
    if(id!="20")for(auto& f:take.frames){auto& e=f.actor[JUNE].e;const float k=sat(e.knit);e.knit*=.34f;e.outer*=1-.45f*k;e.inner+=(.21f+.43f*k)*(1-.8f*sat(e.inner));}
    if(take.id=="00"){
        Take next("01");
        rehearse(next);
        float end=take.frames.back().time;
        for(auto& a:take.frames)matchCut(a,next.at(0),ss(end-.411f,end,a.time));
    }
}
} // namespace jf
