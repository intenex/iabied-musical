#pragma once
#include "seated.hpp"
#include <initializer_list>

namespace jf {
inline float boards(V v){
    // The rug by the table, the small runner by the front door and
    // the slightly lower hall floors. Ease across each textile edge.
    V q=rot(v-Z*23,Y,-.02f);
    float rug=ss(1136,1080,fabsf(q.x))*ss(923,867,fabsf(q.z));
    float rug2=ss(254,199,fabsf(v.x-1887))*ss(484,432,fabsf(v.z+608));
    return -2.5f+6*rug+15*rug2-5.5f*ss(2520,2600,v.x)-4.5f*ss(-2090,-2190,v.x);
}
inline float contactHeight(Frame foot,Role who){
    // The high point of the local floor beneath heel, ball and toe.
    float h=ankleHeight(who),k=h/78.1f;
    float support=-1e4f;
    for(float z:{-51.f,34.f,107.f,128.f}){
        V p=foot.at(V{0,-h,z*k});
        float gap=z>120?3.f:0.f;
        support=std::max(support,boards(p)-p.y-gap);
    }
    return support;
}
inline void stepTurn(Take& take,Role who,int side,float a,float b,float delay,float peak){
    // Turning on the spot at the counter, step with the leading
    // foot first and bring the trailing one round under the hips.
    int id=side?FOOT_R:FOOT_L;
    Frame before=take.sec(a).actor[who].bone[id],after=take.sec(b).actor[who].bone[id];
    float yaw=atan2f(dot(cross(before.z,after.z),Y),dot(before.z,after.z));
    for(auto& s:take.frames){
        if(s.time<=a||s.time>=b)continue;
        float t=ramp(a+(b-a)*delay,b-(b-a)*(.342f-delay),s.time);
        float w=smooth(t);
        Frame f=before.turn(Y,yaw*w);
        f.o=mix(before.o,after.o,w);
        f.o.y+=peak*sq(sinf(pi*t));
        f.o+=f.z*(peak*.585f*sq(sinf(pi*t)));
        s.actor[who].bone[id]=f;
    }
}
// On a turn or a rise from a chair the two feet can briefly leave
// together. Keep a supporting foot until the other has taken the
// weight. Compress the approach and the departure about the same beat.
inline void weightTransfer(Take& take,Role who){
    int n=int(take.frames.size());
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    auto grounded=[&](int i,int joint){
        return pose(i).bone[joint].o.y<ankleHeight(who)+2.83f;
    };
    auto unsupported=[&](int i){
        return pose(i).visible&&!grounded(i,FOOT_L)&&!grounded(i,FOOT_R);
    };
    for(int i=0;i<n;){
        if(!unsupported(i)){++i;continue;}
        int a=i-1;
        float height=0;
        while(i<n&&unsupported(i)){
            height=std::max(height,pose(i).bone[HIPS].o.y);
            ++i;
        }
        // A seated actor can lift both feet to turn in the chair.
        if(a<0||i==n||height<501||!pose(a).visible||!pose(i).visible)continue;
        int old=grounded(a,FOOT_L)?FOOT_L:FOOT_R;
        int next=grounded(i,FOOT_L)?FOOT_L:FOOT_R;
        if(old==next)continue;
        int start=a,end=i;
        while(start>0&&pose(start).visible&&!grounded(start,next))--start;
        while(end<n-1&&pose(end).visible&&!grounded(end,old))++end;
        if(!pose(start).visible||!pose(end).visible)continue;
        auto reach=[&](int foot,int u,int v){
            Frame from=pose(u).bone[foot],to=pose(v).bone[foot];
            return 84+len(to.o-from.o)+91*len(to.z-from.z);
        };
        float land=reach(next,start,i),leave=reach(old,a,end);
        int meet=std::clamp(int(roundf(mix(float(start),float(end),land/(land+leave)))),a,i);
        auto retime=[&](int joint,int first,int last,int from,int to){
            if(last-first<2||to<=from)return;
            vector<Frame> frames;
            for(int t=first;t<=last;t++)frames.push_back(pose(t).bone[joint]);
            for(int t=first+1;t<last;t++){
                float x=(last-first)*ramp(from,to,t);
                int j=std::min(last-first-1,int(x));
                const auto& u=frames[j];const auto& v=frames[j+1];
                float f=x-j;
                pose(t).bone[joint]=Frame::look(mix(u.o,v.o,f),mix(u.z,v.z,f),mix(u.y,v.y,f));
            }
        };
        retime(next,start,i,start,meet);
        retime(old,a,end,meet,end);
    }
    // Give the longest crossing in each walk time to clear the other
    // leg. These beats are at 30 fps, after the weight transfers above.
    // Start on the named foot. On the frame before each landing the
    // other shoe still supports the body. Move only the airborne arc,
    // keeping the body, dialogue and any prop contact on their own clock.
    auto walk=[&](int foot,int lift,std::initializer_list<int> landings){
        for(int land:landings){
            int mid=(lift+land)/2;
            if(take.fps!=30||land>=n||grounded(mid,foot))
                throw std::runtime_error("Review footfalls for book-"+take.id);
            int a=mid,b=mid;
            while(a>0&&!grounded(a,foot))--a;
            while(b<n-1&&!grounded(b,foot))++b;
            if(abs(lift-a)>2||abs(land-b)>2)
                throw std::runtime_error("Changed swing for book-"+take.id);
            vector<Frame> source;
            for(int t=a;t<=b;t++)source.push_back(pose(t).bone[foot]);
            for(int t=std::min(lift,a);t<=std::max(land,b);t++){
                float q=(b-a)*ramp(lift,land,t);
                int j=std::min(b-a-1,int(q));
                auto& u=source[j];auto& v=source[j+1];
                float f=q-j;
                Frame shoe=Frame::look(mix(u.o,v.o,f),mix(u.z,v.z,f),mix(u.y,v.y,f));
                if(t>lift&&t<land)shoe.o.y=std::max(shoe.o.y,ankleHeight(who)+3.9f);
                pose(t).bone[foot]=shoe;
            }
            lift=land-1;
            foot=foot==FOOT_L?FOOT_R:FOOT_L;
        }
    };
    const auto& id=take.id;
    if(who==JUNE){
        if(id=="01"){
            walk(FOOT_R,34,{44,54,62,70});
            walk(FOOT_R,1089,{1100,1108});
            walk(FOOT_L,1113,{1120,1128,1136});
        }else if(id=="10"){
            walk(FOOT_R,1282,{1291,1300,1305,1313,1320,1329});
            walk(FOOT_L,1349,{1359,1368,1373,1380,1387});
        }else if(id=="13"){
            walk(FOOT_L,54,{68});
            walk(FOOT_L,74,{85,95});
            walk(FOOT_L,135,{142,148});
            walk(FOOT_L,169,{176,181,186,192,198});
        }else if(id=="14"){
            walk(FOOT_L,389,{400,412,423,434});
            walk(FOOT_L,444,{453,460,465,470,476,483,491});
        }else if(id=="16")walk(FOOT_R,186,{196,204,210,216,224,233});
    }else if(who==FELIX){
        if(id=="04"||id=="09")walk(FOOT_L,19,{28,36,42,48,57,65});
        else if(id=="10")walk(FOOT_L,1379,{1388,1395,1401,1406,1411,1418});
        else if(id=="15"){
            walk(FOOT_R,38,{46,54,59,64,71,78});
            walk(FOOT_R,328,{337});
            walk(FOOT_R,342,{349,357,366});
        }
    }
}

inline const SoleSurface* supportSurface(const Take& take,Role who){
    // The send-off has a separate path over the doorstep. Keep its
    // guide poses, and the child's and visitor's contacts, unchanged.
    if(take.id=="20"||(who!=JUNE&&who!=FELIX))return nullptr;
    static const SoleSurface june(JUNE),felix(FELIX);
    return who==JUNE?&june:&felix;
}

inline void support(Take& take,const vector<Action>& raw,Role who,int side){
    int id=side?FOOT_R:FOOT_L;
    float h=ankleHeight(who);
    auto* surface=supportSurface(take,who);
    // Collect each stance interval before moving any bones. The
    // pelvis and knee are still free to rotate over a fixed support.
    const int n=int(raw.size());
    vector<Frame> pins(n);
    vector<float> hold(n);
    auto grounded=[&](int i){
        const auto& p=raw[i].actor[who];
        return p.visible&&p.bone[id].o.y<h+2.83f;
    };
    for(int i=0;i<n;){
        if(!grounded(i)){i++;continue;}
        int start=i;
        while(i<n&&grounded(i))i++;
        int mid=(start+i-1)/2;
        Frame mark=raw[mid].actor[who].bone[id];
        mark=Frame::look(mark.o,mark.z*V{1,0,1});
        mark.o.y=h;
        for(int j=std::max(0,start-3);j<std::min(n,i+3);j++){
            float w=ss(3.77f,0,std::max(0,std::max(start-j,j-i+1)));
            if(w>hold[j]){pins[j]=mark;hold[j]=w;}
        }
    }
    std::optional<ChairSteps> seating;
    if(surface)seating.emplace(take,raw,pins,who,side);
    // The filmed walk sometimes has only four airborne samples between
    // two contact frames. Blending a weighted pin into both ends would
    // squeeze nearly the entire stride into one sample. Reconstruct an
    // arc over the *whole* travel, with the same take-off and touchdown.
    // Maintain the lateral clearance of the original path on corners.
    vector<Frame> travel(n);
    vector<float> amount(n);
    vector<V> detour(n,V{});
    struct Roll {float angle=0,weight=0;};
    vector<Roll> flex(n);
    for(int i=0;i<n;){
        if(grounded(i)||!raw[i].actor[who].visible){++i;continue;}
        int start=i-1;
        while(i<n&&raw[i].actor[who].visible&&!grounded(i))++i;
        if(start<0||i>=n||!grounded(start)||!grounded(i))continue;
        const Frame& first=pins[start];const Frame& last=pins[i];
        float yaw=atan2f(dot(cross(first.z,last.z),Y),dot(first.z,last.z));
        float frames=i-start;
        float speed=len(last.o-first.o)/frames;
        float rotate=fabsf(yaw)/frames;
        float weight=std::max(ss(24,62,speed),ss(.04f,.16f,rotate));
        // Even a short heel pull can have just three free samples.
        if(surface)weight=std::max(weight,ss(7,17,speed)*ss(11,6,frames));
        if(weight<=0)continue;
        float ramp=mix(.352f,.162f,std::max(ss(52,133,speed),ss(.174f,.33f,rotate)));
        auto pace=[&](float t){
            if(t<ramp)return t*t/(2*ramp*(1-ramp));
            if(t>1-ramp)return 1-sq(1-t)/(2*ramp*(1-ramp));
            return (t-.5f*ramp)/(1-ramp);
        };
        // Spread acceleration over actual frame intervals. The integral
        // of a continuous ease sampled this coarsely can spend most of
        // the stride in the middle two frames. Use a wider plateau on
        // turns so the toe doesn't whip past the standing leg.
        float cap=mix(.266f*frames+.64f,.141f*frames+.95f,ss(.164f,.312f,rotate));
        auto stride=[&](int k){return std::min({float(k),frames+1-k,cap});};
        float total=0,covered=0;
        for(int k=1;k<=i-start;k++)total+=stride(k);
        float quick=surface?ss(36,78,std::max(speed,rotate*237.f)):0;
        V normal=unit(cross(Y,last.o-first.o),first.x);
        float side=0,mass=0;
        for(int j=start+1;j<i;j++){
            float t=(j-start)/frames;
            float w=sq(sinf(pi*t));
            side+=w*dot(normal,raw[j].actor[who].bone[id].o-first.o);mass+=w;
        }
        float bow=mass>0?66*tanhf(1.38f*side/(mass*66)):0;
        // Clear a chair leg or a crossing shoe. Tie each detour to its
        // swing, so both ends stay fixed if a landing is re-timed.
        V edge{};
        auto crosses=[&](int f){return start<f&&f<i;};
        if(surface&&id==FOOT_R){
            if(who==FELIX&&take.id=="15"&&crosses(44))edge={-99,0,-65};
            if(who==FELIX&&take.id=="08"&&crosses(399))edge={57,0,64};
            if(who==JUNE&&take.id=="01"&&crosses(74))edge={4,0,-27};
            if(who==JUNE&&take.id=="14"&&crosses(467))edge={-12,0,-17};
        }
        if(surface&&id==FOOT_L&&who==FELIX&&take.id=="15"&&crosses(49))edge={-23,0,0};
        for(int j=start+1;j<i;j++){
            float t=(j-start)/frames;
            covered+=stride(j-start);
            float u=mix(pace(t),covered/total,quick);
            travel[j]=first.turn(Y,yaw*u);
            travel[j].o=mix(first.o,last.o,u)+normal*(bow*sq(sinf(pi*t)));
            amount[j]=weight;
            detour[j]=edge*sq(sinf(pi*t));
            // Roll off the ball of the foot and extend the heel to
            // land. A sidestep or a seated turn keeps its own pitch.
            if(surface&&speed>22){
                V path=unit(last.o-first.o);
                float step=ss(159,470,len(last.o-first.o))*ss(.26f,.85f,dot(path,first.z));
                step*=ss(.12f,.81f,dot(path,last.z))*ss(504,688,raw[j].actor[who].bone[HIPS].o.y);
                float roll=sinf(pi*t)*(.069f+.317f*cosf(pi*t));
                flex[j]={roll*(.57f+.43f*ss(4,9,frames)),step};
            }
        }
    }
    for(int i=0;i<n;i++){
        const auto& src=raw[i].actor[who];
        if(!src.visible)continue;
        auto& p=take.frames[i].actor[who];
        auto& foot=p.bone[id];
        auto& knee=p.bone[id-1].o;
        auto& hip=p.bone[id-2].o;
        Frame planned=src.bone[id];
        // Suppress the backwards creep caused by the centred smoothing
        // filter. Anchor to the original mark and rock about the toe
        // at push-off, then the heel just before planting.
        float lift=fmaxf(0,planned.o.y-h);
        float swing=ss(.16f,17.f,lift);
        V z=unit(mix(mix(planned.z,foot.z,swing),pins[i].z,hold[i]));
        float pitch=asinf(std::clamp(-z.y,-.38f,.38f));
        V center=mix(planned.o,foot.o,swing);
        center.xz=mix(V{center.x,0,center.z},pins[i].o,hold[i]).xz;
        if(amount[i]>0){
            center.xz=mix(center,travel[i].o,amount[i]).xz;
            z=unit(mix(unit(z*V{1,0,1}),travel[i].z,amount[i]));
        }
        center+=detour[i];
        float rise=fmaxf(0,center.y-h);
        float angle=.89f*pitch*ss(.12f,18.f,lift);
        float desired=mix(angle,flex[i].angle,flex[i].weight);
        foot=Frame::look(center,z*V{1,0,1}).turn(X,desired);
        float clearance=fmaxf(rise*.537f,rise-fabsf(angle)*(angle>0?83:40));
        clearance=hold[i]>=1?0:fmaxf(1.92f,clearance*(1-hold[i]*.53f));
        bool seated=seating&&seating->mark[i].has_value();
        if(seated){
            foot=*seating->mark[i];
            clearance=std::max(0.f,foot.o.y-h);
            if(clearance>0)clearance=std::max(clearance,1.92f);
            flex[i].weight=0;
        }
        float height=surface?-surface->gap(foot,side):contactHeight(foot,who);
        if(flex[i].weight>0){
            // Some of the ankle height now comes from the lifted
            // heel. Avoid adding that height twice at toe-off.
            float roll=height+surface->gap(foot.turn(X,angle-desired),side);
            clearance=std::max(2.49f,clearance-.731f*std::max(0.f,roll));
        }
        foot.o.y+=height+clearance-(surface?.11f:.7f);
        V a=src.bone[id-2].o,b=src.bone[id-1].o,c=planned.o;
        // Keep the bend plane of the performed knee, even when the
        // heel is lifted or a foot moves over the rug's piping.
        float scale=who==FELIX?1.06f:who==JUNE?1.f:who==OKAFOR?1.02f:.68f;
        float upper=std::clamp(len(a-b),350.f*scale,356.f*scale);
        // A re-timed ankle and the guide knee can be on different
        // frames. Use the cast's rest lengths in the floor solve.
        float lower=surface?(who==FELIX?393.f:372.04f):std::clamp(len(c-b),369.f*scale,373.f*scale);
        float d=len(foot.o-hip);
        V line=unit(foot.o-hip);
        float pull=std::max(0.f,d-(upper+lower-.73f));
        hip+=line*std::min(pull,12.f*scale);
        d=std::max(1.f,len(foot.o-hip));
        float along=(d*d+sq(upper)-sq(lower))/(2*d);
        V mid=hip+line*along;
        // Transport the bend direction from the performed leg, then
        // solve its length on this arc. Using the old knee position as
        // a pole makes a flexed knee snap ahead on a tight corner.
        V pole{};
        for(int dt=-5;dt<=5;dt++){
            auto& ref=raw[std::clamp(i+dt,0,n-1)].actor[who];
            if(!ref.visible)continue;
            auto joint=ref.bone;
            V aim=unit(joint[id].o-joint[id-2].o);
            V upper=joint[id-1].o-joint[id-2].o;
            V perp=upper-aim*dot(aim,upper);
            V push=unit(perp+joint[HIPS].z*18.f);
            pole+=push*bell(.361f*dt);
        }
        V body=p.bone[HIPS].z;
        V base=unit(body-line*dot(body,line),foot.z);
        V outside=side?-p.bone[HIPS].x:p.bone[HIPS].x;
        float press=ss(436,643,hip.y);
        pole=unit(pole,base)+press*(base*.44f+foot.z*.17f+outside*.068f);
        V out=unit(pole-line*dot(pole,line),base);
        float radius=root(sq(upper)-sq(along));
        if(seated)out=seatedBend(take,i,who,side,hip,line,mid,radius,out);
        knee=mid+out*radius;
    }
}
} // namespace jf
