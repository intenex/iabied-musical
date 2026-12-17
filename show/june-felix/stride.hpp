#pragma once
#include "settle.hpp"

namespace jf {
// As a hand comes from the side of the chair to the lap, the thigh
// becomes a support. Follow its slope to the knee and roll the palm
// onto the cloth. Bring the wrist across only after the fingertips
// have passed over the raised edge.
inline void lapSupport(Take& take){
    for(Role who:{JUNE,FELIX})for(int side:{0,1}){
        float sign=side?-1.f:1.f,scale=who==JUNE?1.f:1.06f;
        int n=int(take.frames.size());
        vector<V> step(n);
        struct Rest {
            V top,leg,axis,up,out,span,palm;
            float gate=0,tilt=0,uncurl=0;
            bool active=false;
        };
        vector<Rest> rests(n);
        for(int i=0;i<n;i++){
            auto& p=take.frames[i].actor[who];
            Frame hip=p.bone[HIPS];
            if(!p.visible||p.anchor[side]>0||hip.o.y>=681)continue;
            Gesture hand(p,side);
            V start=hand.wrist.o;
            V q=hip.local(start);
            float gate=ss(681,555,hip.o.y)*ss(732,624,start.y)*ss(457,357,q.z)*ss(-122,-48,q.z);
            if(!gate)continue;
            int k=side?THIGH_R:THIGH_L;
            V top=p.bone[k].o,v=p.bone[k+1].o-top,axis=unit(v);
            V lateral=sign*unit(cross(hip.y,axis),hip.x);
            V up=unit(cross(axis,lateral)*sign,Y);
            V probe=mix(start,hand.finger[1][3].xyz,.5f)-top;
            float slope=dot(lateral,probe);
            float lean=ss(32,119,slope);
            float angle=1.53f*lean;
            V out=up*cosf(angle)+lateral*sinf(angle);
            float d=dot(probe,out);
            gate*=ss(164,86,d);
            V span=lateral*cosf(angle)-up*sinf(angle);
            V palm=unit((hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f-start);
            V back=hand.wrist.y;
            float rise=ss(-.011f,.55f,-dot(palm,up))*ss(.43f,.83f,dot(axis,palm));
            float flat=ss(-.42f,.83f,dot(back,up))*ss(105,215,q.z);
            float support=gate*(1-lean)*ss(144,91,start.y-hip.o.y);
            float roll=atan2f(dot(cross(back,up),palm),dot(back,up));
            roll=std::clamp(roll,-.727f,.727f)*support*ss(.38f,.83f,dot(axis,palm))*ss(-.75f,.25f,dot(back,up));
            float settle=support*rise*flat*.397f;
            rests[i]={top,v,axis,up,out,span,palm,gate,roll,settle,true};
        }
        for(int i=0;i<n;i++)if(rests[i].active){
            auto& r=rests[i];
            Gesture hand(take.frames[i].actor[who],side);
            V start=hand.wrist.o;
            float sum=0,roll=0,settle=0;
            for(int j=std::max(i-6,0);j<=std::min(n-1,i+6);j++){
                float a=bell((i-j)*.364f);
                sum+=a;roll+=a*rests[j].tilt;settle+=a*rests[j].uncurl;
            }
            roll/=sum;settle/=sum;
            V palm=r.palm;
            V hinge=unit(cross(palm,r.up),hand.wrist.x);
            auto w=hand.wrist;
            auto rotate=[&](V v){return rot(rot(v,palm,roll),hinge,settle);};
            if(roll||settle)hand.move({start,rotate(w.x),rotate(w.y),rotate(w.z)},0);
            if(!r.gate)continue;
            V top=r.top,v=r.leg,axis=r.axis,out=r.out,span=r.span;
            float required=0;
            auto measure=[&](V point,float r){
                V offset=point-top;
                float u=sat(dot(offset,v)/dot(v,v));
                V gap=offset-u*v;
                float radius=scale*.981f*(78-24*ss(0,1,u)-7.15f*ss(.47f,.03f,u))+r+1.35f;
                float across=dot(gap,span);
                float height=root(sq(radius)-sq(across)-sq(dot(gap,axis)));
                float margin=(height-dot(gap,out))*ss(radius+11,radius-14,fabsf(across));
                required=std::max(required,margin);
            };
            measure(start,23*scale);
            measure(mix(start,hand.finger[1][0].xyz,.56f),21*scale);
            for(auto& digit:hand.finger)for(auto& j:digit)measure(j.xyz,j.w);
            step[i]=out*(std::min(108.f,required)*r.gate);
        }
        for(int i=0;i<n;i++)if(rests[i].active){
            V lift={};
            float total=0;
            for(int j=std::max(i-6,0);j<=std::min(i+6,n-1);j++){
                float influence=bell((j-i)*.403f);
                total+=influence;
                lift+=step[j]*influence;
            }
            // Start the lift before contact. Follow the mean normal
            // when the support changes from the side to the top.
            V normal=unit(step[i]+.21f*lift/total,rests[i].out);
            lift/=total;
            float required=dot(step[i],normal);
            for(int j=std::max(0,i-5);j<=std::min(i+5,n-1);j++)
                required=std::max(required,dot(step[j],normal)-2.95f*sq(float(i-j)));
            lift+=normal*std::max(0.f,required-dot(lift,normal));
            lift*=ss(681,618,take.frames[i].actor[who].bone[HIPS].o.y);
            if(len(lift)>.01f){
                auto& p=take.frames[i].actor[who];
                Gesture(p,side).shift(lift,.48f);
                elbowArc(p,side,scale);
            }
        }
        // The load can pass onto the other knee, or reach the outside
        // seam mid-stride. Keep the whole hand together and start to
        // ease it out several frames before the closest approach.
        vector<V> correction(n);
        for(int i=0;i<n;i++){
            auto& p=take.frames[i].actor[who];
            if(!p.visible||p.anchor[side]>.01f)continue;
            Gesture h(p,side);
            V start=h.wrist.o;
            if(start.y>p.bone[HIPS].o.y+314)continue;
            V palm=(h.finger[1][0].xyz+h.finger[2][0].xyz)*.5f;
            float depth=0;
            for(int k:{THIGH_L,THIGH_R}){
                V origin=p.bone[k].o,v=p.bone[k+1].o-origin;
                if(dot(v,v)<.01f)continue;
                auto measure=[&](V pt,float r){
                    float t=sat(dot(pt-origin,v)/dot(v,v));
                    V d=pt-origin-v*t;
                    float reach=scale*.981f*(78-24*ss(0,1,t)-7.15f*ss(.47f,.03f,t));
                    float overlap=reach+r+.32f-len(d);
                    if(overlap>depth){
                        correction[i]=unit(d,Y)*fminf(23,overlap);
                        depth=overlap;
                    }
                };
                measure(start,24*scale);
                measure(mix(start,palm,.55f),22*scale);
                for(auto& finger:h.finger)for(auto& q:finger)measure(q.xyz,q.w);
            }
        }
        for(int i=0;i<n;i++){
            auto& p=take.frames[i].actor[who];
            if(!p.visible||p.anchor[side]>.01f)continue;
            V lift={};
            float weight=0;
            for(int j=std::max(0,i-8);j<=std::min(n-1,i+8);j++){
                float w=ss(9,0,abs(i-j));
                float m=w*w*len(correction[j]);
                lift+=correction[j]*(w*m);
                weight+=m;
            }
            if(weight<.0001f)continue;
            lift/=weight;
            V normal=unit(correction[i],Y);
            lift+=normal*fmaxf(0,len(correction[i])-dot(lift,normal));
            Gesture(p,side).shift(lift,.49f);
            elbowArc(p,side,scale);
        }
    }
}

// Lift the arm before the low point of a stride can brush a corner
// of the oak top. The whole hand clears together, including the thumb.
inline float overOak(const Pose& p,int side){
    if(p.bone[HIPS].o.y<=538)return 0;
    float lift=0;
    for(auto& digit:p.finger[side])for(auto& joint:digit){
        V v=joint.xyz;
        float x=fabsf(v.x)-489,z=fabsf(v.z)-329;
        float d=fminf(fmaxf(x,z),0.f)+hypotf(fmaxf(0,x),fmaxf(0,z))-61-joint.w;
        lift=fmaxf(lift,ss(58,1,d)*fmaxf(0,632+joint.w-v.y));
    }
    return lift*ss(538,639,p.bone[HIPS].o.y);
}

// A feathered anchor includes several exposures after the fingertips
// leave the handle. Let the elbow lead the return during that tail.
inline float loose(const Take& take,int i,Role who,int side){
    if(take.id=="01"&&who==JUNE&&i<877)return ss(865,876,i);
    float contact=take.frames[i].actor[who].anchor[side];
    if(take.id=="10"&&who==FELIX&&!side)return ss(.976f,.015f,contact);
    return ss(.408f,.004f,contact);
}

inline void followHand(Take& take,const vector<V>& before,Role who,int side){
    const int n=int(take.frames.size());
    const int joint=side?WRIST_R:WRIST_L;
    const float scale=who==JUNE?1:1.06f;
    vector<Frame> arc(n);
    vector<float> weight(n),wood(n);
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    for(int i=0;i<n;i++){
        Pose& p=pose(i);
        arc[i]=p.bone[joint];
        if(!p.visible||!loose(take,i,who,side))continue;
        float delta=len(p.finger[side][1][3].xyz-before[i]);
        for(int j=std::max(0,i-8);j<=std::min(n-1,i+8);j++)
            weight[j]=fmaxf(weight[j],ss(.3f,13,delta)*ss(9,2,abs(j-i)));
    }
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        if(!p.visible||!loose(take,i,who,side)||!weight[i])continue;
        Gesture hand(p,side);
        auto& w=hand.wrist;
        float low=ss(812,649,w.o.y)*ss(257,109,w.o.y-p.bone[HIPS].o.y);
        float standing=ss(626,708,p.bone[HIPS].o.y);
        float above=ss(297,148,w.o.y-p.bone[HIPS].o.y);
        float free=loose(take,i,who,side)*weight[i]*fmaxf(low,above*standing);
        if(!free)continue;
        V o{};
        float count=0;
        for(int j=std::max(i-7,0);j<=std::min(i+7,n-1);j++)if(pose(j).visible){
            float a=bell((i-j)*.324f);
            Frame h=p.bone[HIPS],b=pose(j).bone[HIPS];
            V here=h.at(b.local(arc[j].o));
            V shift=here-arc[j].o;
            // Keep the radius of a fast turn. Smoothing the position
            // in the room alone takes a shortcut through the body.
            o+=(arc[j].o+h.x*dot(h.x,shift)*.947f*standing)*a;
            count+=a;
        }
        hand.shift((o/count-w.o)*(.953f*free),.52f);
        wood[i]=overOak(p,side);
    }
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        if(!p.visible||!loose(take,i,who,side)||!weight[i])continue;
        Gesture hand(p,side);
        float lift=0;
        for(int j=std::max(i-7,0);j<=std::min(i+7,n-1);j++)
            lift=fmaxf(lift,wood[j]*ss(8,0,abs(j-i)));
        if(lift>0)hand.shift(Y*lift,.274f);
        elbowArc(p,side,scale);
    }
}

// During an unweighted swing the hand leads the elbow through space.
// Keep the acceleration modest, with a one-sided limit at the garment.
inline void turnArc(Take& take,Role who,int side){
    int n=int(take.frames.size()),k=side?WRIST_R:WRIST_L;
    float scale=who==JUNE?1:1.06f;
    vector<V> initial(n),current(n),next(n),normal(n);
    vector<float> guard(n),room(n);
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        V w=p.bone[k].o;
        initial[i]=current[i]=w;
        auto& h=p.bone[HIPS];
        if(!p.visible||!p.stride||!loose(take,i,who,side))continue;
        V q=h.local(w);
        guard[i]=loose(take,i,who,side)*ss(604,737,h.o.y)*ss(323,144,q.y)*ss(327,201,fabsf(q.z));
        float x=side?-q.x:q.x;
        V out=h.x*(side?-1.f:1.f);
        normal[i]=unit(out*ss(44,173,x)+h.z*q.z*.0067f,out);
        float safe=who==JUNE?241:238;
        room[i]=std::clamp(dot(w-h.o,normal[i])-safe,1.6f,38.f);
    }
    for(int step=0;step<24;step++){
        for(int i=1;i+1<n;i++){
            if(!guard[i]||!pose(i-1).visible||!pose(i+1).visible)continue;
            V target=mix(initial[i],(current[i-1]+current[i+1])*.5f,.962f);
            V v=mix(current[i],target,.84f);
            V axis=normal[i];
            v+=axis*fmaxf(0,dot(initial[i]-v,axis)-room[i]);
            V ray=v-pose(i).bone[k-2].o;
            v-=unit(ray)*fmaxf(0,len(ray)-372.7f*scale);
            next[i]=mix(initial[i],v,guard[i]);
        }
        for(int i=1;i+1<n;i++)if(guard[i]&&pose(i-1).visible&&pose(i+1).visible)
            current[i]=next[i];
    }
    for(int i=1;i+1<n;i++)if(guard[i]){
        auto& p=pose(i);
        Gesture(p,side).shift(current[i]-initial[i],.47f);
        elbowArc(p,side,scale);
    }
}

// Track the actual plane of the knuckles. The orientation of the wrist
// bone is only a guide during the switch between gripping and resting.
inline void carryPalm(Take& take,Role who,int side){
    int n=int(take.frames.size()),k=side?WRIST_R:WRIST_L;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    vector<Frame> palm(n);
    vector<float> weight(n);
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        if(!p.visible)continue;
        auto& wrist=p.bone[k];
        auto& f=p.finger[side];
        V finger=unit((f[1][0].xyz+f[2][0].xyz)*.5f-wrist.o);
        V across=unit(f[0][0].xyz-f[3][0].xyz);
        V normal=unit(cross(finger,across),wrist.y);
        if(dot(normal,wrist.y)<0)normal=-normal;
        palm[i]=Frame::look(wrist.o,finger,normal);
        auto& h=p.bone[HIPS];V q=h.local(wrist.o);
        if(!p.stride)continue;
        float release=loose(take,i,who,side);
        if(take.id=="10"&&who==FELIX&&!side)
            release=ss(32.484f,32.751f,take.frames[i].time);
        weight[i]=release*ss(415,207,q.y)*ss(408,177,fabsf(q.z));
    }
    for(int i=0;i<n;i++)if(weight[i]){
        V z={},y={};
        auto& p=pose(i);
        Gesture hand(p,side);
        auto& w=hand.wrist;
        for(int j=std::max(i-6,0);j<=std::min(n-1,i+6);j++)if(pose(j).visible){
            float u=bell((i-j)*.284f);
            z+=palm[j].z*u;
            y+=palm[j].y*u;
        }
        Frame src=palm[i];
        Frame dest=shortTurn(src,Frame::look(w.o,z,y),.89f*weight[i]);
        V axis=unit(w.o-hand.elbow.o);
        float bend=acosf(std::clamp(dot(dest.z,axis),-1.f,1.f));
        float relax=fmaxf(0,bend-.756f)*ss(.763f,1.414f,bend)*weight[i];
        V toward=unit(cross(dest.z,axis),w.x);
        auto rotate=[&](V v){
            return rot(dest.dir({dot(v,src.x),dot(v,src.y),dot(v,src.z)}),toward,relax);
        };
        hand.move({w.o,rotate(w.x),rotate(w.y),rotate(w.z)},0);
    }
}

// Keep the lower sleeve beside the turning rib cage. In a fast pivot
// a world-space average can carry both elbow and cuff into the shirt.
// Slide the elbow about the shoulder-to-wrist axis, keeping both bones.
inline void sleeveArc(Take& take){
    int n=int(take.frames.size());
    for(Role who:{JUNE,FELIX})for(int side:{0,1}){
        float sign=side?-1:1,scale=who==JUNE?1:1.06f;
        int k=side?ELBOW_R:ELBOW_L;
        vector<V> goal(n);
        vector<float> strength(n);
        auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
        for(int i=0;i<n;i++){
            auto& p=pose(i);
            if(!p.visible||!p.stride)continue;
            auto& b=p.bone;
            auto& hip=b[HIPS];
            V s=b[k-1].o,e=b[k].o,w=b[k+1].o;
            goal[i]=e;
            V pos=hip.local(w);
            float guard=ss(510,682,hip.o.y)*ss(349,104,pos.y)*ss(383,168,fabsf(pos.z))*loose(take,i,who,side);
            if(!guard)continue;
            Frame rib=b[CHEST];
            V out=unit(hip.x+rib.x*1.5f)*sign;
            V back=-unit(hip.z+rib.z*1.5f);
            V origin=mix(hip.o,rib.o,.64f);
            V line=unit(w-s);
            V center=s+line*dot(line,e-s);
            V radius=e-center;
            float size=len(radius);
            V edge=unit(out-line*dot(line,out),out);
            V rear=unit(cross(edge,line))*sign;
            if(dot(rear,back)<0)rear=-rear;
            float clearance=dot(e-origin,out);
            float away=dot(e-origin,back);
            float need=(who==JUNE?217:226)-.00182f*sq(away);
            float weight=ss(need+19,need-5,clearance);
            strength[i]=guard*weight;
            float sideward=std::clamp((need-dot(center-origin,out))/fmaxf(size*dot(edge,out),1.f),.174f,.966f);
            V round=edge*sideward+rear*root(1-sq(sideward));
            goal[i]=center+unit(mix(unit(radius),round,guard*weight),round)*size;
        }
        for(int i=0;i<n;i++)if(pose(i).visible&&pose(i).stride){
            auto& b=pose(i).bone;
            auto& h=b[HIPS];
            V e=b[k].o;
            V value{};
            float count=0,weight=0;
            for(int j=std::max(0,i-6);j<=std::min(n-1,i+6);j++)if(pose(j).visible&&pose(j).stride){
                auto& other=pose(j).bone[HIPS];
                float a=bell((i-j)*.36f);
                V local=h.at(other.local(goal[j]));
                value+=mix(goal[j],local,.81f)*a;
                count+=a;
                weight=fmaxf(weight,strength[j]*ss(7,2,abs(i-j)));
            }
            if(!weight||!loose(take,i,who,side))continue;
            V shoulder=b[k-1].o,wrist=b[k+1].o;
            V line=unit(wrist-shoulder),middle=mix(shoulder,wrist,.5f);
            V v=mix(e,value/count,weight*loose(take,i,who,side));
            V dir=v-middle;
            float radius=root(sq(187*scale)-.25f*sq(len(wrist-shoulder)));
            V offset=dir-line*dot(line,dir);
            b[k].o=mix(v,middle+unit(offset)*mix(len(offset),radius,.73f),weight*.91f);
        }
        // Carry the change of direction through a few exposures.
        // The shoulder and hand have momentum even when the cloth stops
        // the elbow. Leave the grip alone and share the turn over the arc.
        vector<V> target(n),next(n);
        for(int i=0;i<n;i++)target[i]=pose(i).bone[k].o;
        for(int it=0;it<27;it++){
            for(int i=1;i+1<n;i++)if(pose(i).visible&&pose(i).stride){
                auto& b=pose(i).bone;
                V elbow=b[k].o;
                float ease=loose(take,i,who,side);
                if(!pose(i-1).visible||!pose(i+1).visible||!ease){
                    next[i]=elbow;continue;
                }
                V midway=.5f*(pose(i-1).bone[k].o+pose(i+1).bone[k].o);
                V pos=mix(elbow,mix(target[i],midway,.893f),.482f);
                if(i>=2&&i+2<n&&pose(i-2).visible&&pose(i+2).visible){
                    V left=pose(i-2).bone[k].o,right=pose(i+2).bone[k].o;
                    pos+=(2*midway-1.5f*elbow-.25f*(left+right))*.229f;
                }
                for(int j=0;j<2;j++){
                    V u=pos-b[k-1].o,v=pos-b[k+1].o;
                    pos+=.269f*((187*scale-len(u))*unit(u)+(187*scale-len(v))*unit(v));
                }
                V outward=unit(b[HIPS].x+b[CHEST].x*1.5f)*sign;
                V near=mix(b[HIPS].o,b[CHEST].o,.64f);
                float margin=dot(target[i]-near,outward);
                float space=1.38f+ss(216,269,margin)*28;
                pos+=outward*fmaxf(0,dot(target[i]-pos,outward)-space);
                next[i]=mix(target[i],pos,ease);
            }
            for(int i=1;i+1<n;i++)if(pose(i).visible&&pose(i).stride)
                pose(i).bone[k].o=next[i];
        }
    }
}

// While somebody pivots, an interpolated wrist can follow a chord
// straight through the hip. Carry the loose arm around the outside
// instead. Compute the arc in the pelvis frame so the fingers can
// still trail a turning shoulder.
inline void swingClear(Take& take){
    const auto& id=take.id;
    bool walking=id=="01"||id=="03"||id=="04"||id=="06"||id=="08"||id=="09"||id=="10"||
                 id=="13"||id=="14"||id=="15"||id=="16"||id=="18"||id=="18~enforce"||
                 id=="06~learn-values"||id=="13~ai-checks-ai"||id=="14~warning";
    if(!walking)return;
    const int n=int(take.frames.size());
    for(Role who:{JUNE,FELIX})for(int side:{0,1}){
        const float sign=side?-1.f:1.f;
        const bool man=who==FELIX;
        const float scale=man?1.06f:1.f;
        if((id=="04"||id=="18~enforce")&&(!man||side))continue;
        if(id=="03"&&(!man||!side))continue;
        if(id=="01"&&man)continue;
        vector<V> before(n);
        for(int i=0;i<n;i++)before[i]=take.frames[i].actor[who].finger[side][1][3].xyz;
        auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
        struct Step {
            float goal=0,gate=0;
            Frame wrist;
        };
        vector<Step> path(n);
        for(int i=0;i<n;i++){
            auto& p=pose(i);
            if(!p.visible)continue;
            // Both hands still carry the carton through the first step.
            if(id=="01"&&i<=865)continue;
            p.stride=ss(490,645,p.bone[HIPS].o.y);
            Gesture hand(p,side);
            Frame h=p.bone[HIPS];
            if(id=="14"&&!man&&!side){
                // Start the arc after the fingers unwrap. The wrist
                // clears the shoulder while the arm is still following
                // the handle. Wait to start the ordinary arm swing.
                float t=take.frames[i].time;
                float wide=bump(1.281f,1.555f,1.63f,1.938f,t);
                if(wide)hand.shift(p.bone[CHEST].dir({32,3,48})*wide,.78f);
            }
            if(!loose(take,i,who,side))continue;
            if(id=="10"&&man&&!side){
                // Bring the forearm round the open door with his turn.
                float t=take.frames[i].time;
                float drop=ss(32.832f,33.127f,t);
                float w=bump(32.688f,32.944f,33.127f,33.466f,t);
                if(w){
                    V start=h.local(hand.wrist.o);
                    V goal={mix(203.f,226.f,drop),start.y,mix(166.f,5.f,drop)};
                    hand.shift(h.dir(goal-start)*w,.62f);
                }
            }
            V q=h.local(hand.wrist.o);
            float hang=dot(h.y,hand.wrist.o-hand.finger[1][3].xyz);
            float gate=loose(take,i,who,side)*ss(492,648,h.o.y)*ss(213,88,q.y)*ss(257,149,fabsf(q.z))*ss(15,93,hang);
            if(!gate)continue;
            int l=side?THIGH_R:THIGH_L;
            V hip=h.local(p.bone[l].o),v=h.local(p.bone[l+1].o)-hip;
            float ease=ss(277,173,sign*q.x);
            float roll=sign*ease*gate;
            auto rotate=[&](V a){return rot(rot(a,h.y,.273f*roll),h.z,.147f*roll);};
            float goal=0;
            auto check=[&](V point,float radius){
                V r=h.local(hand.wrist.o+rotate(point-hand.wrist.o));
                float u=sat(dot(r-hip,v)/dot(v,v));
                V center=hip+u*v;
                float rad=(78-24*ss(0,1,u))*scale+radius+10;
                float lane=sign*center.x+root(sq(rad)-sq(r.z-center.z)-sq(r.y-center.y));
                float waist=man?209:216;
                float depth=man?154:165;
                float cloth=(waist+radius)*root(1-sq(r.z/(depth+radius)));
                float length=man?71:165;
                cloth*=ss(-length-radius-23,-length+radius,r.y);
                float x=std::max(cloth,lane)+sign*(q.x-r.x);
                goal=std::max(goal,x);
            };
            check(hand.wrist.o,26);
            check(mix(hand.wrist.o,hand.finger[1][0].xyz,.52f),28);
            for(auto& d:hand.finger)for(auto& a:d)check(a.xyz,a.w+1.9f);
            auto& step=path[i];
            step.gate=gate;
            step.goal=std::max(sign*q.x,goal);
            const Frame& w=hand.wrist;
            step.wrist={w.o,rotate(w.x),rotate(w.y),rotate(w.z)};
        }
        for(int i=0;i<n;i++){
            auto& step=path[i];
            if(!step.gate)continue;
            float mean=0,total=0;
            for(int j=std::max(0,i-7);j<=std::min(n-1,i+7);j++){
                float w=path[j].gate*bell((i-j)*.322f);
                mean+=w*path[j].goal;total+=w;
            }
            auto& p=pose(i);Gesture hand(p,side);
            Frame h=p.bone[HIPS];
            V out=h.x*sign;
            float x=dot(hand.wrist.o-h.o,out);
            float goal=std::max(step.goal-1.f,mix(step.goal,mean/total,.92f));
            V w=hand.wrist.o+out*((goal-x)*step.gate);
            V shoulder=p.bone[side?UPPER_R:UPPER_L].o;
            V ray=w-shoulder;
            float d=len(ray)-scale*369;
            w-=unit(ray)*(.5f*(d+sqrtf(d*d+49.f))*step.gate);
            step.wrist.o=w;
            hand.move(step.wrist,.56f);
            auto& elbow=hand.elbow.o;
            float e=dot(elbow-h.o,out);
            float error=std::max(0.f,(man?201.f:196.f)-e);
            elbow+=out*(error*step.gate);
            elbowArc(p,side,scale);
        }
        followHand(take,before,who,side);
        turnArc(take,who,side);
        carryPalm(take,who,side);
    }
}
} // namespace jf
