#pragma once
#include "finger-motion.hpp"
#include "intent.hpp"

// A hand with nothing to do lies on the table. The guide takes leave it hanging an inch and a half
// over the wood on a stiff thumb. Whenever a palm is quiet, face down and over the bare board, set its
// heel down, let the knuckles stand a little higher, and bend every finger until its own pad touches.
namespace jf::laid {
constexpr float TOP=630;              // the table's surface, mm
constexpr float HEEL=28;              // the wrist joint above it
constexpr float ARCH=7,ROLL=6;        // degrees: knuckles above the wrist, thumb side above the little finger
constexpr float QUIET=60,BUSY=170;    // mm/s at the wrist
constexpr float LOW=125;              // a palm higher than this is on its way somewhere
constexpr float CLEAR=13,ASIDE=80;    // mm: room beside a cup, and how far a hand may shift to find it
constexpr float INSET=74,PULL=205;    // mm: how far in from the edge the knuckles lie, and how far a hand hovering beside the table comes in
constexpr float OVER=42;              // mm it is lifted over the edge on the way
constexpr float STICK=14,STICK_TURN=5; // mm and degrees the arm may wander before a lying hand goes with it
constexpr float SCOOT=11;             // mm the heel comes up while it does
constexpr float IN_LINE=25;           // degrees between a lying hand and its forearm
constexpr int SHORTEST=15,GAP=9;      // frames: a rest worth taking, a pause that does not end one
constexpr float SETTLE=4.6f;          // frames: how softly it lands and leaves
constexpr float BEND[]={22,29,33,36}; // degrees at the middle joint, index to little finger
constexpr float FAN[]={-5,-.5f,4.5f,10};
constexpr float THUMB[]={25,31,27};   // how far each joint of the thumb points away from the hand

// A long thing lies along a line: a spoon, a phone. Everything else is a circle on the table.
struct Block {V a,b;float radius;};
inline std::array<Block,COUNT> clutter(const Action& s){
    std::array<Block,COUNT> out{};
    const float round[COUNT]={0,270,44,46,78,60,17,128,62,62,0,114};
    for(int k=0;k<COUNT;k++)if(s.prop[k].visible&&round[k]&&s.prop[k].model.o.y>TOP-60&&s.prop[k].model.o.y<TOP+260){
        const Frame& m=s.prop[k].model;
        float back=k==SPOON?94:k==PHONE?34:0,front=k==SPOON?68:k==PHONE?34:0;
        out[k]={m.at({0,0,-back}),m.at({0,0,front}),round[k]};
    }
    return out;
}
// What there is to lie on under a point: the board, a sheet of paper, the front of the open laptop.
inline float surface(const Action& s,V at){
    float y=TOP;
    if(s.prop[LETTER].visible&&s.prop[LETTER].model.z.y>.985f&&s.prop[LETTER].model.o.y<TOP+8){
        V l=s.prop[LETTER].model.local(at);
        y+=2*ss(4,-4,fmaxf(fabsf(l.x)-108,fabsf(l.y-140)-140));
    }
    if(s.prop[LAPTOP].visible){
        V l=s.prop[LAPTOP].model.local(at);
        float in=ss(9,-1,fmaxf(fabsf(l.x)-160,fabsf(l.z)-115)),keys=ss(39,31,l.z)*ss(-94,-86,l.z)*ss(151,144,fabsf(l.x));
        y+=in*(s.screen>0?13.3f+3.6f*keys:25.8f);
    }
    return y;
}
struct Place {float free=0;V move{};}; // may it lie down here, and how far aside to miss the clutter
inline Place place(const Take& take,int i,int who,int h){
    const int n=int(take.frames.size()),W=h?WRIST_R:WRIST_L;
    const auto& a=take.frames[i];const auto& p=a.actor[who];
    if(!p.visible||p.anchor[h]>.02f||(who==FELIX&&a.turnPage>0))return {};
    const Frame& w=p.bone[W];const auto& f=p.finger[h];
    V knuckle=.5f*(f[1][0].xyz+f[2][0].xyz),fore=unit(w.o-p.bone[W-1].o);
    const V rim=intent::BOARD_HALF-V{INSET,0,INSET};
    auto inward=[&](V at){return V{std::clamp(at.x,-rim.x,rim.x)-at.x,0,std::clamp(at.z,-rim.z,rim.z)-at.z};};
    const float beside=len(inward(knuckle)),off=ss(20,90,beside); // a hand that hovers next to the table
    float ok=ss(mix(.42f,.12f,off),mix(.68f,.36f,off),w.y.y)*ss(LOW+15,LOW-10,w.o.y-TOP)*ss(mix(4.f,-52.f,off),mix(14.f,-34.f,off),w.o.y-TOP)*ss(-.87f,-.74f,fore.y)*ss(PULL,PULL-15,beside);
    if(off>0)ok*=ss(640,560,p.bone[HIPS].o.y);
    if(ok<=0)return {};
    const auto &before=take.frames[std::max(0,i-4)].actor[who],&after=take.frames[std::min(n-1,i+4)].actor[who];
    if(before.visible&&after.visible)ok*=ss(BUSY,QUIET,len(after.bone[W].o-before.bone[W].o)*take.fps/float(std::min(n-1,i+4)-std::max(0,i-4)));
    V spots[12]{w.o,knuckle};for(int d=0;d<5;d++){spots[2*d+2]=f[d][3].xyz;spots[2*d+3]=f[d][1].xyz;}
    // Slide off whatever is in the way, but only as far as nobody would notice.
    V move=inward(knuckle);const V onto=move;auto things=clutter(a);
    for(int round=0;round<24;round++){
        V worst{};float deep=.2f;
        for(auto& b:things)if(b.radius>0)for(V s:spots){
            V q=(s+move)*V{1,0,1},a0=b.a*V{1,0,1},d=b.b*V{1,0,1}-a0;
            V near=a0+d*sat(dot(q-a0,d)/fmaxf(1,dot(d,d)));
            float in=b.radius+CLEAR-len(q-near);
            if(in>deep){deep=in;worst=unit(q-near,unit(w.o*V{1,0,1}))*in;}
        }
        if(deep<=.2f)break;
        move+=worst*.8f;move+=inward(knuckle+move);
        if(round==23)ok=0;
    }
    ok*=ss(ASIDE,ASIDE-12,len(move-onto));
    ok*=ss(-6,14,fminf(intent::BOARD_HALF.x-fabsf(knuckle.x+move.x),intent::BOARD_HALF.z-fabsf(knuckle.z+move.z)));
    if(ok<=0)return {};
    if(a.prop[LAPTOP].visible){
        // Not under the screen, and a hand that is already at the keys keeps its own business.
        const Frame& m=a.prop[LAPTOP].model;float on=0;
        for(V s:spots){V l=m.local(s+move);float in=ss(6,-6,fmaxf(fabsf(l.x)-160,fabsf(l.z)-115));on=fmaxf(on,in);ok*=1-in*ss(-62,-74,l.z);}
        ok*=1-on*ss(46,42,w.o.y-TOP);
    }
    if(a.prop[LETTER].visible){const Frame& m=a.prop[LETTER].model;if(m.z.y<.985f||m.o.y>TOP+8)for(V s:spots)ok*=ss(150,240,len(s-m.o));}
    for(int r=0;r<4;r++)if(r!=who&&a.actor[r].visible)for(int j=0;j<2;j++)
        ok*=ss(120,190,len(knuckle-.5f*(a.actor[r].bone[j?WRIST_R:WRIST_L].o+a.actor[r].finger[j][2][1].xyz)));
    return {ok,move};
}
// Where the wrist goes: at a spot on the table, pointing along `ahead`; `x` only tells which side the thumb is on.
inline Frame bed(V spot,V ahead,V x,int h,float floor){
    V thumb=cross(Y,ahead);if(dot(thumb,x)*(h?1:-1)<0)thumb=-thumb;
    V z=ahead*cosf(ARCH*deg)+Y*sinf(ARCH*deg);
    return Frame::look({spot.x,floor+HEEL,spot.z},z,unit(Y-thumb*tanf(ROLL*deg)));
}
// The fingers of a hand lying in that bed. `t` keeps them from being a cast.
inline void drape(Q (&f)[5][4],const Action& s,const Frame& w,int h,float t,float phase){
    V ahead=unit(w.z*V{1,0,1}),thumb=unit(w.x*V{1,0,1})*(h?1.f:-1.f);
    auto chain=[&](int d,const float* yaw,float b1,float b2){
        float l[3];for(int k=0;k<3;k++)l[k]=len(f[d][k+1].xyz-f[d][k].xyz);
        auto run=[&](float a,bool write){
            V at=f[d][0].xyz;const float down[]={a,a+b1,a+b1+b2};
            for(int k=0;k<3;k++){
                V flat=ahead*cosf(yaw[k]*deg)+thumb*sinf(yaw[k]*deg);
                at+=l[k]*(flat*cosf(down[k]*deg)-Y*sinf(down[k]*deg));
                if(write)f[d][k+1].xyz=at;
            }
            return at.y-f[d][3].w-surface(s,at)-.4f;
        };
        float lo=-14,hi=70;for(int k=0;k<18;k++){float m=.5f*(lo+hi);(run(m,false)>0?lo:hi)=m;}
        run(.5f*(lo+hi),true);
    };
    for(int d=0;d<4;d++){
        const float fan=-FAN[d],yaw[]={fan,fan,fan};
        const float bend=BEND[d]+2.4f*sinf(.83f*t+phase+1.9f*d)+1.3f*sinf(1.71f*t+2.3f*phase+d);
        chain(d,yaw,bend,.52f*bend);
    }
    chain(4,THUMB,5,4);
}
inline void layDown(Take& take){
    const int n=int(take.frames.size());
    for(int who:{JUNE,FELIX})for(int h=0;h<2;h++){
        const int W=h?WRIST_R:WRIST_L;
        vector<char> rest(n,0);vector<V> aside(n,V{});
        for(int i=0;i<n;i++){auto at=place(take,i,who,h);rest[i]=at.free>.36f;aside[i]=at.move;}
        auto runs=[&](char value,int least,auto keep){
            for(int i=0;i<n;){int j=i;while(j<n&&rest[j]==rest[i])j++;
                if(rest[i]==value&&j-i<least&&keep(i,j))std::fill(rest.begin()+i,rest.begin()+j,char(!value));i=j;}
        };
        // a hand that only shifts its weight stays down
        runs(0,GAP,[&](int a,int b){if(!a||b==n)return false;for(int i=a;i<b;i++){auto& p=take.frames[i].actor[who];if(!p.visible||p.bone[W].o.y>TOP+LOW||p.bone[W].y.y<.6f)return false;}return true;});
        runs(1,SHORTEST,[&](int a,int b){return a>0&&b<n;});
        vector<float> down(n);vector<Frame> to(n);
        for(int i=0;i<n;i++){float sum=0,all=0;for(int k=-14;k<=14;k++){float g=bell(k/SETTLE);sum+=g*rest[std::clamp(i+k,0,n-1)];all+=g;}down[i]=ss(.06f,.9f,sum/all);}
        // On the wood it does not drift: it keeps its place until the arm has really gone somewhere else,
        // then goes along with the heel a little raised.
        vector<V> spot(n),ahead(n);vector<float> lift(n);
        for(int a=0;a<n;){
            if(down[a]<=.002f||!take.frames[a].actor[who].visible){++a;continue;}
            int b=a;while(b<n&&down[b]>.002f&&take.frames[b].actor[who].visible)++b;
            vector<V> way(b-a),face(b-a);
            auto lying=[&](int j){while(j<b&&!rest[j])++j;if(j==b){j=b-1;while(j>a&&!rest[j])--j;}return j;};
            for(int i=a;i<b;i++){
                int j=rest[i]?i:lying(i);if(!rest[i]){int k=i;while(k>a&&!rest[k])--k;if(rest[k]&&(!rest[j]||i-k<j-i))j=k;}
                const Pose& p=take.frames[j].actor[who];const Frame& w=p.bone[W];
                // the hand stays roughly in line with its own forearm
                V z=unit(w.z*V{1,0,1},X),fore=unit((w.o-p.bone[W-1].o)*V{1,0,1},z);
                float turn=atan2f(cross(fore,z).y,dot(fore,z))/deg;
                way[i-a]=(w.o+aside[j])*V{1,0,1};face[i-a]=rot(fore,Y,std::clamp(turn,-IN_LINE,IN_LINE)*deg);
            }
            V at=way[0],to=face[0];
            for(int i=a;i<b;i++){
                V d=way[i-a]-at;float far=len(d);if(far>STICK)at+=d*((far-STICK)/far);
                float turn=atan2f(cross(to,face[i-a]).y,dot(to,face[i-a]))/deg;
                if(fabsf(turn)>STICK_TURN)to=rot(to,Y,(turn-copysignf(STICK_TURN,turn))*deg);
                spot[i]=at;ahead[i]=to;
            }
            vector<V> o(spot.begin()+a,spot.begin()+b),z(ahead.begin()+a,ahead.begin()+b);
            for(int i=a;i<b;i++){
                V so{},sz{};float all=0;
                for(int k=-12;k<=12;k++){int j=std::clamp(i+k,a,b-1);float g=bell(k/5.5f);so+=g*o[j-a];sz+=g*z[j-a];all+=g;}
                spot[i]=so/all;ahead[i]=unit(sz,X);
            }
            for(int i=a;i<b;i++){
                float speed=len(spot[std::min(b-1,i+2)]-spot[std::max(a,i-2)])*take.fps/float(std::max(1,std::min(b-1,i+2)-std::max(a,i-2)));
                lift[i]=SCOOT*ss(14,110,speed);
            }
            a=b;
        }
        for(int i=0;i<n;i++)if(down[i]>.002f&&take.frames[i].actor[who].visible){
            float up=0,all=0;for(int k=-6;k<=6;k++){int j=std::clamp(i+k,0,n-1);float g=bell(k/3.f);up+=g*lift[j];all+=g;}
            // The heel lies on whatever is under it. Under the knuckles there is only the fingers' own arch.
            const Frame& w=take.frames[i].actor[who].bone[W];
            const float far=ss(40,150,len((spot[i]-w.o)*V{1,0,1})),arc=OVER*far*4*down[i]*(1-down[i]);
            to[i]=bed(spot[i],ahead[i],w.x,h,surface(take.frames[i],spot[i])+up/all+arc);
        }
        for(int i=0;i<n;i++)if(down[i]>.002f&&take.frames[i].actor[who].visible){
            Pose& p=take.frames[i].actor[who];Gesture g(p,h);
            HandShape was,lie;was.read(g.finger,g.wrist);
            g.solve(to[i],down[i],g.elbow.o-p.bone[h?UPPER_R:UPPER_L].o);
            // Shape the fingers in the finished bed, then join the two along each finger's own arc.
            Q f[5][4];Frame bedded=to[i];
            for(int d=0;d<5;d++)for(int k=0;k<4;k++){f[d][k]=g.finger[d][k];f[d][k].xyz=bedded.at(g.wrist.local(g.finger[d][k].xyz));}
            drape(f,take.frames[i],bedded,h,take.frames[i].time,1.7f*who+2.9f*h);
            lie.read(f,bedded);
            HandShape::between(was,lie,down[i],down[i]).write(g.finger,g.wrist);
        }
    }
}
} // namespace jf::laid
