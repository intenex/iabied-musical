#pragma once
#include "performance.hpp"

namespace jf {
inline Frame shortTurn(Frame a,Frame b,float t){
    if(t<=0)return a;
    if(t>=1)return b;
    auto qa=simd_quaternion(simd_matrix(a.x,a.y,a.z));
    auto qb=simd_quaternion(simd_matrix(b.x,b.y,b.z));
    auto q=simd_slerp(qa,qb,t);
    return {mix(a.o,b.o,t),simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
}
// Borrow a free-arm pose in shoulder space. Keep the head, chest,
// shoulder position and other arm on their own performance clocks.
inline void sampleArm(Pose& dest,const Take& take,Role who,int side,float at){
    int i=int(at);
    float u=at-i;
    const auto& a=take.frames.at(i).actor[who];
    const auto& b=take.frames.at(i+1).actor[who];
    int shoulder=side?UPPER_R:UPPER_L;
    V delta=dest.bone[shoulder].o-mix(a.bone[shoulder].o,b.bone[shoulder].o,u);
    for(auto k:{side?UPPER_R:UPPER_L,side?ELBOW_R:ELBOW_L,side?WRIST_R:WRIST_L}){
        dest.bone[k]=shortTurn(a.bone[k],b.bone[k],u);
        dest.bone[k].o+=delta;
    }
    for(int d=0;d<5;d++)for(int k=0;k<4;k++){
        auto& target=dest.finger[side][d][k];
        target=mix(a.finger[side][d][k],b.finger[side][d][k],u);
        target.xyz+=delta;
    }
}
// Transfer a hand in its own wrist frame. Blending the fingertips in
// world space would shorten each finger during a roll of the palm.
struct Gesture {
    Pose& p;
    int side;
    Frame& elbow;
    Frame& wrist;
    Q (&finger)[5][4];
    Gesture(Pose& a,int i):p(a),side(i),elbow(p.bone[i?ELBOW_R:ELBOW_L]),
        wrist(p.bone[i?WRIST_R:WRIST_L]),finger(p.finger[i]){}
    void shift(V delta,float follow=.47f){
        elbow.o+=delta*follow;
        wrist.o+=delta;
        for(auto& digit:finger)for(auto& j:digit)j.xyz+=delta;
    }
    void move(Frame to,float follow=.39f){
        for(auto& digit:finger)for(auto& j:digit)j.xyz=to.at(wrist.local(j.xyz));
        elbow.o+=(to.o-wrist.o)*follow;
        wrist=to;
    }
    void solve(Frame goal,float weight,V pole){
        if(weight<=0)return;
        auto& shoulder=p.bone[side?UPPER_R:UPPER_L];
        V origin=shoulder.o;
        float upper=len(elbow.o-origin),lower=len(wrist.o-elbow.o);
        auto q0=simd_quaternion(simd_matrix(wrist.x,wrist.y,wrist.z));
        auto q1=simd_quaternion(simd_matrix(goal.x,goal.y,goal.z));
        simd_quatf q=simd_slerp(q0,q1,weight);
        Frame dest{mix(wrist.o,goal.o,weight),simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
        V direction=unit(dest.o-origin);
        float d=std::clamp(len(dest.o-origin),fabsf(upper-lower)+1,upper+lower-.64f);
        dest.o=origin+d*direction;
        float along=(d*d+upper*upper-lower*lower)/(2*d);
        float radius=root(upper*upper-along*along);
        V center=origin+direction*along;
        auto reject=[&](V v){return unit(v-direction*dot(direction,v),Y);};
        V old=reject(elbow.o-center),target=reject(pole);
        // Rotate in the elbow's plane. Normalising the linear blend of
        // opposite pole vectors would snap the joint across the arm.
        float angle=atan2f(dot(cross(old,target),direction),dot(old,target));
        elbow.o=center+rot(old,direction,angle*ss(.01f,.84f,weight))*radius;
        move(dest,0);
    }
    void shape(int d,float amount,V a,V b,V c,V t){
        const V pts[]={a,b,c,t};
        for(int j=0;j<4;j++){
            auto& q=finger[d][j];
            q.xyz=mix(q.xyz,wrist.at(pts[j]),amount);
        }
    }
    void relax(float t,Role actor,const string& id){
        // Keep pinches, grips and pointing hands. The open-palmed beats
        // have a small independent fan, knuckle roll and delayed curl,
        // strongest in the ring and little fingers.
        float airborne=ss(668,789,wrist.o.y);
        if(airborne<=0)return;
        float scale=finger[1][0].w/8.61f;
        float extension=1;
        for(int j=0;j<4;j++){
            V end=wrist.local(finger[j][3].xyz)/scale;
            V base=wrist.local(finger[j][0].xyz)/scale;
            extension*=ss(.85f,.968f,unit(end-base).z)*ss(25,8,fabsf(end.y));
        }
        float amount=extension*airborne;
        if(amount<.0001f)return;
        float s=side?1:-1;
        float phase=.98f*s+2.31f*float(actor);
        float resolve=actor==JUNE&&side&&id=="01"?bump(44.46f,45.09f,45.56f,46.08f,t):0;
        float insist=actor==JUNE&&side&&id=="01"?bump(42.14f,42.58f,42.91f,43.36f,t):0;
        float curl=.87f+.26f*sinf(4.31f*t+phase)+.16f*cosf(t*2.56f-phase);
        float fan=.63f+.26f*cosf(3.56f*t+phase)+.19f*insist;
        for(int j=0;j<4;j++){
            float flex=curl*(.123f+.076f*j+.038f*sinf(t*4.73f+1.5f*j));
            flex=flex*(1-.51f*insist)+resolve*(.096f+.214f*j);
            float flare=(1.39f-j)*s*fan*.097f;
            V base=finger[j][0].xyz;
            V q=base;
            for(int n=1;n<4;n++){
                auto& joint=finger[j][n];
                V offset=joint.xyz-base;
                base=joint.xyz;
                float hinge=(n==1?.43f:n==2?1.f:1.18f)*flex;
                q+=rot(rot(offset,wrist.x,hinge*amount),wrist.y,flare*amount);
                joint.xyz=q;
            }
        }
        V base=finger[4][0].xyz;
        for(int n=1;n<4;n++){
            auto& q=finger[4][n];
            q.xyz=base+rot(q.xyz-base,wrist.y,s*amount*(.167f*fan-.24f*resolve));
        }
    }
    void rest(Frame base,float amount){
        // A heel of the hand on the table with the four finger pads resting
        // in a shallow arch. The thumb opposes them against the near edge.
        if(amount<=0)return;
        V to=mix(wrist.o,base.o,amount);
        move(Frame::look(to,mix(wrist.z,base.z,amount),mix(wrist.y,base.y,amount)));
        for(int i=0;i<4;i++){
            float s=side?1:-1;
            float x=s*(27-18*i);
            float spread=s*(1.34f-i)*6.2f;
            float reach=i==1?1.04f:i==2?.976f:i==3?.81f:1;
            float d=i==3?66:i==1?76:73;
            float lift=-25+finger[i][3].w+.38f;
            shape(i,amount,{x,2.2f-1.2f*i,d},
                {x+.44f*spread,1.12f-2*i,d+33.2f*reach},
                {x+.77f*spread,lift+9.34f,d+53.68f*reach},
                {x+spread,lift,d+68.96f*reach});
        }
        float s=side?1:-1;
        shape(4,amount,{s*23,-6,9},{s*36,-12,34},{s*51,-14,57},{s*62,-15.83f,76});
    }
};
} // namespace jf
