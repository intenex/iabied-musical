#pragma once
// How June and Felix walk. The recorded guide crosses the kitchen in quick little steps, nearly four a
// second. Here every walk keeps its path, its first and its last footprints and its place in the scene,
// and gets the steps a person would take: about two a second, the heel coming up before the toe leaves,
// the heel landing first, the hips riding over the standing leg and the free arms swinging against the legs.
//
//   To change a walk: its row in WALKS. `from` and `to` are frames (30 a second) at which both feet stand;
//   `early` and `late` give it that many more frames before and after, so it is less of a rush;
//   `steps` forces a number of steps, 0 lets plan() choose.
//   check: out/figure/smooth FILM (knees that jump), out/figure/furniture FILM (shoes in chair legs)
#include "intent.hpp"

namespace jf::gait {
struct Walk {const char* id;Role who;int from,to,early,late,steps;};
constexpr Walk WALKS[]={
    {"01",JUNE,34,102,17,4,0},     // in with the box
    {"01",JUNE,1091,1136,20,0,0},  // round the table to her chair
    {"03",FELIX,723,764,2,4,0},
    {"04",FELIX,20,66,18,0,0},     // from the counter to his chair
    {"09",FELIX,20,66,18,0,0},
    {"05",FELIX,1398,1442,8,8,0}, // away from the freezer
    {"06",FELIX,20,64,8,4,0},     // to the window
    {"08",FELIX,21,63,2,4,0},
    {"08",FELIX,378,442,2,6,0},
    {"08",FELIX,799,840,2,4,0},
    {"10",JUNE,1277,1327,0,4,0},  // to the light switch
    {"10",JUNE,1351,1396,5,0,0},  // and back
    {"10",FELIX,1381,1425,6,0,0},
    {"13",JUNE,44,106,2,4,0},
    {"13",JUNE,122,206,4,0,0},     // turns from the switch and back to her chair
    {"14",JUNE,389,490,14,0,0},   // from the cooker, round the table to her chair
    {"15",FELIX,35,76,1,2,0},     // to the whistling kettle: he takes hold of it at 2.4 s
    {"15",FELIX,320,364,16,0,0},
    {"16",JUNE,188,232,18,0,0},
};
constexpr float UNDER=.41f;       // how far into its time on the floor a shoe has the hips over it
constexpr float CADENCE=15;       // frames a step takes when there is time
constexpr float BOB=9,SWAY=15;    // mm the hips rise over the standing leg, and shift towards it
constexpr float HEEL_UP=36*deg,TOE_UP=13*deg,HEEL_RISE=9;
constexpr float ARM_SWING=14*deg,PELVIS=5*deg;
constexpr float TURN=260;         // mm of walking that turning by one radian is worth
constexpr float BALL=85,HEEL=45;  // from the ankle forward to the ball, back to the heel

inline float yawOf(V z){return atan2f(z.x,z.z);}
inline V ahead(float yaw){return {sinf(yaw),0,cosf(yaw)};}
inline V leftOf(float yaw){return {cosf(yaw),0,-sinf(yaw)};}
struct Print {V o{};float yaw=0;};
struct Swing {int foot;float lift,land;Print from,to;V bow{};float length=0,roll=0,pivot=0;};

// Rolling over the ball (angle > 0) or on to the heel (< 0) carries the ankle with it.
inline float ankleShift(float angle,float h){return angle>0?BALL*(1-cosf(angle))+h*sinf(angle):HEEL*(cosf(angle)-1)+h*sinf(angle);}

struct Plan {vector<Swing> swing;float cost=1e9f;};

// `before` and `after`: how many frames there are to the walk before and the walk after.
inline void walk(Take& take,const Walk& w,int before,int after){
    const int n=int(take.frames.size()),A=std::max(0,w.from-w.early),B=std::min(n-1,w.to+w.late);
    if(B-A<12)return;
    const auto old=take.frames;const Role who=w.who;
    const float h=ankleHeight(who),scale=who==FELIX?1.06f:1.f,leg=353*scale+(who==FELIX?393.f:372.f);
    auto P=[&](int i)->const Pose&{return old[std::clamp(i,0,n-1)].actor[who];};
    auto down=[&](int i,int s){return P(i).bone[s?FOOT_R:FOOT_L].o.y<h+2.83f;};
    // the way the hips go, on the longer clock, without the lurch of each old step
    // It is drawn from a little before the first shoe leaves to a little after the last one lands.
    constexpr int ROOM=7;const int in0=std::clamp(before/2,1,ROOM),in1=std::clamp(after/2,1,ROOM);
    const int Z=std::max(0,A-in0),M=std::min(n-1,B+in1)-Z+1;
    vector<V> hip(M),way(M);vector<float> yaw(M),turn(M);
    {
        vector<float> guide(n);float last=0;
        for(int i=std::max(0,w.from-30);i<=std::min(n-1,w.to+30);i++){float y=yawOf(P(i).bone[HIPS].z);last+=remainderf(y-last,tau);guide[i]=last;}
        // The recorded walk lurches: a crawl, then a dash. Go the same way at one easy pace.
        const int span=w.to-w.from;vector<float> gone(span+1,0),pace(B-A+1,0);
        for(int k=1;k<=span;k++){V d=P(w.from+k).bone[HIPS].o-P(w.from+k-1).bone[HIPS].o;d.y=0;gone[k]=gone[k-1]+len(d)+TURN*fabsf(guide[w.from+k]-guide[w.from+k-1])+.4f;}
        for(int k=1;k<=B-A;k++){float x=(k-.5f)/(B-A);pace[k]=pace[k-1]+ss(-.04f,.27f,x)*ss(1.04f,.73f,x);}
        for(int i=0;i<M;i++){
            float at=pace[std::clamp(Z+i-A,0,B-A)]/pace[B-A]*gone[span];int c=0;while(c<span-1&&gone[c+1]<at)c++;
            float u=w.from+c+ramp(gone[c],gone[c+1],at);int k=std::min(int(u),n-2);float f=u-k;
            hip[i]=mix(P(k).bone[HIPS].o,P(k+1).bone[HIPS].o,f);yaw[i]=mix(guide[k],guide[k+1],f);
        }
        for(int i=0;i<M;i++){
            V sum{};float all=0,y=0;const int r=std::min({9,i,M-1-i});
            for(int k=-r;k<=r;k++){float g=bell(k/4.f);sum+=hip[i+k]*g;y+=yaw[i+k]*g;all+=g;}
            way[i]=sum/all;way[i].y=0;turn[i]=y/all;
        }
    }
    auto wayAt=[&](float t){t=std::clamp(t-Z,0.f,M-1.001f);int k=int(t);return mix(way[k],way[k+1],t-k);};
    auto turnAt=[&](float t){t=std::clamp(t-Z,0.f,M-1.001f);int k=int(t);return mix(turn[k],turn[k+1],t-k);};
    // where the feet stand before and after
    auto stand=[&](int at,int step,int s){
        const int F=s?FOOT_R:FOOT_L;int i=at;
        for(int k=0;k<=14;k++){int j=std::clamp(at+k*step,0,n-1);if(down(j,s)&&len((P(j).bone[F].o-P(at).bone[F].o)*V{1,0,1})<140){i=j;break;}}
        V o=P(i).bone[F].o;return Print{{o.x,h,o.z},yawOf(P(i).bone[F].z)};
    };
    const Print first[2]={stand(down(Z,0)?Z:w.from,-1,0),stand(down(Z,1)?Z:w.from,-1,1)};
    const int end=std::max(w.to,Z+M-1);const Print final[2]={stand(down(end,0)?end:w.to,1,0),stand(down(end,1)?end:w.to,1,1)};
    const float half=.5f*len(P(w.from).bone[THIGH_L].o-P(w.from).bone[THIGH_R].o)-4;
    auto plan=[&](int count,int lead){
        Plan out;const float ds=std::clamp(.14f*(B-A)/count,1.f,3.f),T=(B-A+ds)/count;
        Print now[2]={first[0],first[1]};float since[2]={float(A),float(A)};
        out.cost=sq((T-CADENCE)/(T<CADENCE?2.f:5.f));
        auto stood=[&](int s,float from,float to){ // how well a leg serves from landing to lift
            float worst=0,twist=0;
            for(float t=from;t<=to;t+=1){
                V d=now[s].o-(wayAt(t)+leftOf(turnAt(t))*(s?-half:half));d.y=0;
                worst=fmaxf(worst,len(d)*(dot(d,ahead(turnAt(t)))<0?.78f:1.f)); // the heel coming up lengthens a leg behind
                twist=fmaxf(twist,fabsf(remainderf(now[s].yaw-turnAt(t),tau)));}
            out.cost+=1.4f*sq(fmaxf(0,(worst-270)/50))+.8f*sq(fmaxf(0,(twist/deg-55)/18));
        };
        for(int k=0;k<count;k++){
            Swing g;g.foot=(lead+k)%2;g.lift=A+k*T;g.land=g.lift+T-ds;const float side=g.foot?-1:1;
            stood(g.foot,since[g.foot],g.lift);
            g.from=now[g.foot];
            g.pivot=std::clamp(remainderf(turnAt(g.lift)-g.from.yaw,tau),-38*deg,38*deg); // turning on the ball of the foot
            if(k>=count-2)g.to=final[g.foot];
            else{
                const float mid=g.land+UNDER*(T+ds),y=turnAt(mid);
                g.to={wayAt(mid)+leftOf(y)*(side*(half-6)),y+side*5*deg};g.to.o.y=h;
            }
            V d=g.to.o-g.from.o;g.length=len(d);
            const Print& other=now[1-g.foot];
            const float y=turnAt(g.land),apart=side*dot(g.to.o-other.o,leftOf(y)),front=dot(g.to.o-other.o,ahead(y));
            out.cost+=sq(fmaxf(0,(g.length/(T-ds)-66)/16))+1.2f*sq(fmaxf(0,(75-apart)/34))*ss(330,170,fabsf(front));
            // pass the standing foot with a hand's breadth between the ankles
            if(g.length>60){
                V along=unit(d);float s=dot(other.o-g.from.o,along);
                if(s>-60&&s<g.length+60){
                    V aside=leftOf(turnAt(.5f*(g.lift+g.land)))*side;aside=unit(aside-along*dot(aside,along),aside);
                    float gap=dot(g.from.o+along*std::clamp(s,0.f,g.length)-other.o,aside);
                    g.bow=aside*fmaxf(0,112-gap);out.cost+=sq(len(g.bow)/110);
                }
            }
            for(float u:{.3f,.5f,.7f}){V f=mix(g.from.o,g.to.o,smooth(u))+g.bow*sq(sinf(pi*u));float t=mix(g.lift,g.land,u);f-=wayAt(t)+leftOf(turnAt(t))*(side*half);f.y=0;out.cost+=.5f*sq(fmaxf(0,(len(f)-250)/60));}
            g.roll=ss(130,520,g.length)*ss(.1f,.8f,dot(unit(d,ahead(y)),ahead(y)));
            now[g.foot]=g.to;since[g.foot]=g.land;out.swing.push_back(g);
        }
        for(int s:{0,1}){
            if(len(now[s].o-final[s].o)>25||fabsf(remainderf(now[s].yaw-final[s].yaw,tau))>12*deg)out.cost+=40;
            stood(s,since[s],B);
        }
        return out;
    };
    Plan best;
    for(int count=w.steps?w.steps:2;count<=(w.steps?w.steps:12);count++)for(int lead:{0,1}){auto p=plan(count,lead);if(p.cost<best.cost)best=p;}
    if(getenv("GAIT")){
        printf("%s %s %d-%d: %d steps, cost %.1f\n",w.id,who==JUNE?"June":"Felix",A,B,int(best.swing.size()),best.cost);
        for(auto& g:best.swing)printf("   %c %.1f-%.1f  %4.0f mm  bow %3.0f roll %.2f  to %5.0f %5.0f yaw %4.0f\n","LR"[g.foot],g.lift,g.land,g.length,len(g.bow),g.roll,g.to.o.x,g.to.o.z,g.to.yaw/deg);
    }
    // the feet, frame by frame
    struct Shoe {V o{};float yaw=0,angle=0,clear=0;bool up=false;};
    vector<std::array<Shoe,2>> shoe(M);
    for(int s:{0,1}){
        for(int i=0;i<M;i++){
            Shoe f;const float t=Z+i;Print at=first[s];const Swing* next=nullptr;const Swing* past=nullptr;const Swing* on=nullptr;
            for(auto& g:best.swing)if(g.foot==s){if(t>=g.land){at=g.to;past=&g;}else if(t>g.lift)on=&g;else if(!next)next=&g;}
            f.o=at.o;f.yaw=at.yaw;
            if(on){
                const float u=(t-on->lift)/(on->land-on->lift),e=mix(smooth(u),u<.5f?2*u*u:1-2*sq(1-u),.55f);
                f.o=mix(on->from.o,on->to.o,e)+on->bow*sq(sinf(pi*u));
                {const float left=on->from.yaw+on->pivot;f.yaw=left+remainderf(on->to.yaw-left,tau)*smooth(u);}
                f.angle=on->roll*(HEEL_UP*(1+.22f*sinf(pi*fminf(1,u/.36f)))*ss(.62f,.14f,u)-TOE_UP*ss(.5f,.86f,u));
                f.clear=mix(26.f,15.f,on->roll)*sq(sinf(pi*powf(u,.86f)))+2.5f*ss(0,.12f,u)*ss(1,.9f,u);
                f.up=true;
            }else{
                if(next){
                    const float x=ramp(next->lift-HEEL_RISE,next->lift,t); // the heel comes up as the weight leaves it
                    f.angle+=next->roll*HEEL_UP*powf(x,1.7f);f.yaw+=next->pivot*smooth(x);
                }
                if(past)f.angle-=past->roll*TOE_UP*ss(past->land+3.4f,past->land-.4f,t);
            }
            shoe[i][s]=f;
        }
    }
    // the hips: over the standing leg, never further from a shoe than the leg is long
    const float y0=P(A).bone[HIPS].o.y,y1=P(B).bone[HIPS].o.y;
    vector<V> pelvis(M);vector<float> drop(M,0),lean(M,0),reach(M,0);
    auto edge=[&](int i){return ss(0,ROOM,i)*ss(M-1,M-1-ROOM,i);};
    for(int i=0;i<M;i++){
        lean[i]=(shoe[i][1].up?1.f:0.f)-(shoe[i][0].up?1.f:0.f);
        reach[i]=dot(shoe[i][0].o-shoe[i][1].o,ahead(turn[i]))/620;
    }
    auto soft=[&](const vector<float>& v,int i,float size){float s=0,all=0;for(int k=-12;k<=12;k++){float g=bell(k/size);s+=v[std::clamp(i+k,0,M-1)]*g;all+=g;}return s/all;};
    for(int i=0;i<M;i++){
        const float t=Z+i;float speed=i>0&&i<M-1?len(way[i+1]-way[i-1])*15:0,wave=0;
        for(auto& g:best.swing)if(t>=g.lift-2&&t<=g.land+2)wave=fmaxf(wave,sinf(pi*std::clamp((t-g.lift+2)/(g.land-g.lift+4),0.f,1.f)));
        pelvis[i]=way[i]+leftOf(turn[i])*(SWAY*soft(lean,i,4.2f)*edge(i));
        pelvis[i].y=mix(y0,y1,smooth(ramp(A,B,t)))+BOB*ss(150,800,speed)*(2*wave-1.2f)*edge(i);
    }
    auto socket=[&](int i,int s){
        const Pose& p=P(Z+i);V q=p.bone[HIPS].local(p.bone[s?THIGH_R:THIGH_L].o);
        return pelvis[i]+leftOf(turn[i])*q.x+Y*q.y+ahead(turn[i])*q.z;
    };
    auto ankle=[&](int i,int s){
        const Shoe& f=shoe[i][s];V o=f.o+ahead(f.yaw)*ankleShift(f.angle,h);
        o.y=(f.angle>0?h*cosf(f.angle)+BALL*sinf(f.angle):h*cosf(f.angle)-HEEL*sinf(f.angle))+f.clear;return o;
    };
    for(int i=0;i<M;i++)for(int s:{0,1}){
        V a=ankle(i,s),d=socket(i,s)-a;const float flat=hypotf(d.x,d.z),most=.982f*leg;
        const float need=d.y-root(fmaxf(1,sq(most)-sq(flat)));drop[i]=fmaxf(drop[i],need);
        if(getenv("GAIT")&&need>30)printf("      %d %c %s need %.0f flat %.0f front %.0f angle %.0f dy %.0f\n",Z+i,"LR"[s],shoe[i][s].up?"up":"down",need,flat,-dot(d,ahead(turn[i])),shoe[i][s].angle/deg,d.y);
    }
    vector<float> held(M);for(int i=0;i<M;i++)for(int k=-2;k<=2;k++)held[i]=fmaxf(held[i],drop[std::clamp(i+k,0,M-1)]);
    // enough of it that nothing is left over once it is smoothed, here and again with the rest of the scene
    for(int pass=0;pass<5;pass++)for(int i=0;i<M;i++)held[i]+=fmaxf(0,drop[i]-soft(held,i,3.2f));
    if(getenv("GAIT"))printf("   deepest %.0f mm\n",*std::max_element(held.begin(),held.end()));
    for(int i=0;i<M;i++)pelvis[i].y-=soft(held,i,2.8f);
    // the arms, as they hang from the turning shoulders
    struct Arm {V e,w;};vector<std::array<Arm,2>> hang(M);vector<std::array<float,2>> freeArm(M);
    for(int i=0;i<M;i++){
        const Pose& p=P(Z+i);auto carried=intent::load(old[Z+i],who);
        for(int s:{0,1}){
            const int U=s?UPPER_R:UPPER_L;const Frame& c=p.bone[CHEST];
            hang[i][s]={c.local(p.bone[U+1].o)-c.local(p.bone[U].o),c.local(p.bone[U+2].o)-c.local(p.bone[U+1].o)};
            freeArm[i][s]=ss(.5f,.1f,carried.hand[s])*ss(110,10,p.bone[U+2].o.y-p.bone[HIPS].o.y);
        }
    }
    for(int i=0;i<M;i++){
        Action& frame=take.frames[Z+i];Pose& p=frame.actor[who];const Pose& q=P(Z+i);
        const float in=(Z>0?ss(-1,in0,i):1)*(Z+M<n?ss(M,M-1-in1,i):1);
        const V from=q.bone[HIPS].o,to=mix(from,pelvis[i],in);const float spin=remainderf(turn[i]-yawOf(q.bone[HIPS].z),tau)*in;
        auto carried=intent::load(old[Z+i],who);
        auto moved=[&](V v){return to+rot(v-from,Y,spin);};
        auto place=[&](Frame f){return Frame{moved(f.o),rot(f.x,Y,spin),rot(f.y,Y,spin),rot(f.z,Y,spin)};};
        for(int b=0;b<JOINTS;b++)if(b!=FOOT_L&&b!=FOOT_R){Frame f=place(q.bone[b]);if(b==HEAD)f={f.o,q.bone[b].x,q.bone[b].y,q.bone[b].z};p.bone[b]=f;}
        for(int s:{0,1})for(int d=0;d<5;d++)for(int k=0;k<4;k++)p.finger[s][d][k].xyz=moved(q.finger[s][d][k].xyz);
        for(int k=0;k<COUNT;k++)if(carried.prop[k]>0){Frame m=old[Z+i].prop[k].model;frame.prop[k].model=shortTurn(m,place(m),carried.prop[k]);}
        // the pelvis turns with the leading leg; the shoulders stay
        const float twist=-PELVIS*std::clamp(soft(reach,i,1.5f),-1.f,1.f)*edge(i);
        p.bone[HIPS]={to,rot(p.bone[HIPS].x,Y,twist),rot(p.bone[HIPS].y,Y,twist),rot(p.bone[HIPS].z,Y,twist)};
        for(int s:{0,1}){
            const int T=s?THIGH_R:THIGH_L;p.bone[T].o=to+rot(p.bone[T].o-to,Y,twist);
            const Shoe& f=shoe[i][s];
            Frame foot=Frame::look(ankle(i,s),ahead(f.yaw)).turn(X,f.angle);
            if(!f.up&&f.angle<=0)foot.o.y=h;else foot.o.y=fmaxf(foot.o.y,h+3.2f);
            p.bone[T+2]=foot;p.step[s]=f.up?f.clear:0;
            // a knee to match, over the toes
            V a=p.bone[T].o,line=foot.o-a;float up=353*scale,lo=leg-up,d=std::clamp(len(line),60.f,leg-1);line=unit(line);
            float along=(d*d+up*up-lo*lo)/(2*d);V pole=mix(p.bone[HIPS].z,ahead(f.yaw),.45f);pole=unit(pole-line*dot(pole,line),ahead(f.yaw));
            p.bone[T+1].o=a+line*along+pole*root(fmaxf(0,up*up-along*along));
        }
        for(int s:{0,1}){
            float w1=0,w2=0,open=0,all=0;V e{},w0{};
            for(int k=-12;k<=12;k++){int j=std::clamp(i+k,0,M-1);float g=bell(k/5.f);e+=hang[j][s].e*g;w0+=hang[j][s].w*g;open+=freeArm[j][s]*g;all+=g;}
            (void)w1;(void)w2;open=open/all*edge(i);if(open<.01f)continue;
            const Arm& was=hang[i][s];const float upper=len(was.e),fore=len(was.w);
            const float swing=ARM_SWING*std::clamp(soft(reach,std::max(0,i-1),1.8f),-1.f,1.f)*(s?1.f:-1.f); // forward with the other leg
            V ne=rot(unit(e),X,-swing)*upper,nw=rot(unit(w0),X,-swing-.55f*fmaxf(0,swing)-3*deg)*fore;
            ne=unit(mix(was.e,ne,open))*upper;nw=unit(mix(was.w,nw,open))*fore;
            Gesture g(p,s);const int U=s?UPPER_R:UPPER_L;const Frame c=p.bone[CHEST];
            V elbow=p.bone[U].o+c.dir(ne),wrist=elbow+c.dir(nw);
            simd_quatf bend=simd_quaternion(unit(c.dir(was.w)),unit(c.dir(nw)));
            Frame h1{wrist,simd_act(bend,g.wrist.x),simd_act(bend,g.wrist.y),simd_act(bend,g.wrist.z)};
            g.move(h1,0);g.elbow.o=elbow;
        }
    }
    // a shoe that was still shuffling where it now stands, stands
    for(int s:{0,1})for(int way1:{-1,1}){
        const Print& at=way1<0?first[s]:final[s];const int F=s?FOOT_R:FOOT_L;
        for(int k=1;k<=16;k++){int i=way1<0?Z-k:Z+M-1+k;if(i<0||i>=n||!P(i).visible||down(i,s)||len((P(i).bone[F].o-at.o)*V{1,0,1})>70)break;
            take.frames[i].actor[who].bone[F]=Frame::look(at.o,ahead(at.yaw));}
    }
}
// Turning or shifting on the spot. The recording shuffles there: a step of five frames every few degrees. A person takes two
// easy steps for a small turn, three or four for a large one, and none at all for a hand's breadth.
constexpr float STILL=46,STILL_TURN=17;  // mm and degrees a stance may be off before the feet bother to move
constexpr int PIVOT_STEP=13;             // frames
inline vector<Walk> shuffles(Take& take,Role who){
    const int n=int(take.frames.size());const float h=ankleHeight(who);
    auto& f=take.frames;auto P=[&](int i)->Pose&{return f[std::clamp(i,0,n-1)].actor[who];};
    auto walking=[&](int i){for(auto& w:WALKS)if(take.id==w.id&&w.who==who&&i>=w.from-w.early&&i<=w.to+w.late)return true;return false;};
    auto stirs=[&](int i){
        if(i<1||!P(i).visible||!P(i-1).visible||walking(i))return false;
        for(int F:{FOOT_L,FOOT_R}){V d=P(i).bone[F].o-P(i-1).bone[F].o;if(len(d)>1.2f&&len(d)<140)return true;if(P(i).bone[F].o.y>h+4)return true;}
        return false;
    };
    struct Span {int a,b;bool upright;};vector<Span> all;
    for(int i=1;i<n;i++)if(stirs(i)){
        int a=i-1;while(i<n&&stirs(i))i++;
        if(!all.empty()&&a-all.back().b<12&&!walking(a-1)&&!walking(all.back().b+1))all.back().b=i-1;else all.push_back({a,i-1,true});
    }
    vector<Walk> rows;
    auto near=[&](int a,int b){for(int k=0;k<4;k++)if(walking(a-k)||walking(b+k))return true;return false;};
    for(size_t k=0;k<all.size();k++){
        auto& s=all[k];float low=1e9f,go=0;
        for(int i=std::max(0,s.a-12);i<=std::min(n-1,s.b+12);i++)low=fminf(low,P(i).visible?P(i).bone[HIPS].o.y:0);
        for(int i=s.a+1;i<=s.b;i++)go+=len((P(i).bone[HIPS].o-P(i-1).bone[HIPS].o)*V{1,0,1});
        if(getenv("GAIT"))printf("%s %d stirs %d-%d low %.0f go %.0f near %d\n",take.id.c_str(),who,s.a,s.b,low,go,near(s.a,s.b));
        if(low<740||go>330||near(s.a,s.b))continue; // sitting down, or on the way somewhere
        float move=0,turn=0;
        for(int F:{FOOT_L,FOOT_R}){
            const Frame &u=P(s.a).bone[F],&v=P(s.b).bone[F];
            move=fmaxf(move,len((v.o-u.o)*V{1,0,1}));turn=fmaxf(turn,fabsf(remainderf(yawOf(v.z)-yawOf(u.z),tau))/deg);
        }
        int room=(k+1<all.size()?all[k+1].a:n-1)-s.b,since=s.a-(k?all[k-1].b:0);
        for(int d=1;d<room;d++)if(walking(s.b+d))room=d;
        for(int d=1;d<since;d++)if(walking(s.a-d))since=d;
        if(move<STILL&&turn<STILL_TURN){ // stand still until the next real step
            const Frame hold[2]={P(s.a).bone[FOOT_L],P(s.a).bone[FOOT_R]};
            const int until=s.b+room;
            for(int i=s.a;i<=until;i++)for(int q:{0,1})P(i).bone[q?FOOT_R:FOOT_L]=hold[q];
            // whatever follows starts from there
            if(k+1<all.size()&&until==all[k+1].a)for(int q:{0,1}){
                const int F=q?FOOT_R:FOOT_L,A=all[k+1].a+1,B=all[k+1].b;V off=hold[q].o-P(A).bone[F].o;off.y=0;if(len(off)>90)continue;
                const float spin=remainderf(yawOf(hold[q].z)-yawOf(P(A).bone[F].z),tau);const V p0=P(A).bone[F].o;float path=0,gone=0;
                for(int i=A+1;i<=B;i++)path+=len(P(i).bone[F].o-P(i-1).bone[F].o);
                V last=p0;for(int i=A;i<=B;i++){V o=P(i).bone[F].o;gone+=len(o-last);last=o;float left=1-smooth(path>1?gone/path:1);Frame& t=P(i).bone[F];t=t.turn(Y,spin*left);t.o+=off*left;}
            }
            continue;
        }
        const float work=turn+move*.22f;const int steps=work<62?2:work<128?3:4,want=steps*PIVOT_STEP+2;
        int more=std::max(0,want-(s.b-s.a)),late=std::min({more*2/3,std::max(0,room-6),16}),early=std::min({more-late,std::max(0,since-6),6});
        late=std::min(std::max(late,more-early),std::max(0,room-6));
        rows.push_back({take.id.c_str(),who,s.a,s.b,early,late,steps});
    }
    return rows;
}
inline void walk(Take& take){
    vector<Walk> rows;for(auto& w:WALKS)if(take.id==w.id)rows.push_back(w);
    if(take.id!="20"&&!getenv("JF_NO_PIVOT"))for(Role who:{JUNE,FELIX})for(auto& w:shuffles(take,who))rows.push_back(w);
    std::stable_sort(rows.begin(),rows.end(),[](auto& a,auto& b){return a.from<b.from;});
    for(auto& w:rows){
        int before=99,after=99;
        for(auto& v:rows)if(&v!=&w&&v.who==w.who){
            if(v.to<=w.from)before=std::min(before,w.from-w.early-v.to-v.late);
            if(v.from>=w.to)after=std::min(after,v.from-v.early-w.to-w.late);
        }
        walk(take,w,before,after);
    }
}
}
