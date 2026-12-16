#pragma once
#include "gesture.hpp"

namespace jf {
// The far hand of the leaning rest used to turn up into the laptop. Find
// the hold in the source wrist axes, before the screen collision pass.
// Give it a support in the set. Work on intervals, so neither a passing
// hand nor a single noisy frame can trigger a change of business.
namespace tableActing {
enum Support { EDGE, KEYS, PAD, CUP };

inline Support place(const Action& a,const string& id){
    if(!a.prop[LAPTOP].visible||!a.screen)return EDGE;
    string book=id.substr(0,2);
    float t=a.time;
    if(a.prop[MUG2].visible&&len(a.prop[MUG2].model.o-V{-420,630,-220})<2){
        if((book=="07"&&t<8)||(book=="10"&&t<5)||(book=="12"&&t<8)||
           (book=="16"&&t>36)||book=="17"||(book=="19"&&(t<8||t>30)))
            return CUP;
    }
    if((book=="04"&&t<8)||(book=="11"&&t<8)||book=="05"||
       (book=="02"&&t<15)||(book=="15"&&t>24)||book=="03")
        return KEYS;
    return PAD;
}

inline void aroundMug(Gesture& hand,V cup,float u,float t,float phase){
    // The fingers curl around the far side, index just below the lip.
    // Her thumb rubs the glaze beside the handle. Withdraw up and
    // around the handle instead of through the bowl.
    float rock=sinf(phase+t*1.71f);
    float thumb=bell((t-2.37f-.47f*phase)*2.5f)-.52f*bell((t-2.86f-.47f*phase)*3.1f);
    V reach=cup+V{-113,50+.58f*rock,-55};
    float lift=sinf(pi*u);
    reach+=V{-66,0,-189}*lift;
    reach.y+=163*lift;
    hand.solve(Frame::look(reach,X,-Z),u,{-.74f,-1,-.81f});
    for(int k=0;k<4;k++){
        float x=17.65f*k-26.8f;
        float y=-8.65f+.32f*rock;
        float shorten=k==1?-4:k==3?11:0;
        hand.shape(k,u,{x,y+.88f,72-shorten*.56f},
            {x-.65f,y+1.2f,103-shorten},
            {x-.82f,y-.51f,123-shorten},
            {x-1.24f,y-8.09f+shorten*.39f,138-shorten});
    }
    hand.shape(4,u,{-15,-14,19},{-29,-24,39},{-33,-41,58},
                       {-24-4.16f*thumb,-65-1.9f*thumb,67+.42f*thumb});
}

// Metacarpal arch over the keys. Each digit takes a separate path. The
// index trails on the pad as she finishes scrolling, with a second,
// smaller flick. The other fingers stay folded clear of the deck.
inline void notebook(Gesture& hand,Frame base,Support place,float u,float t,float phase,
                     float hit){
    bool pad=place==PAD;
    float soft=cosf(t*1.67f+phase);
    float flick=bell((t-.89f-.121f*phase)*3.47f)+.53f*bell((t-1.52f-.121f*phase)*4.78f);
    float roll=.043f*soft;
    V origin=pad?V{-56,36,188-14*flick}:V{-90,36,112};
    V aim=pad?V{.239f+roll,-.025f,-1}:V{.165f+roll,.004f,-1};
    origin.y+=.66f*soft-.45f*hit;
    Frame wrist=Frame::look(base.at(origin),base.dir(aim),base.dir({-.038f,1,0}));
    float rise=sinf(u*pi);
    float lap=ss(686,542,hand.wrist.o.y);
    wrist.o+=V{-123*lap,32+334*lap,0}*rise;
    hand.solve(wrist,u,{-1,-1,-.92f});
    for(int k=0;k<4;k++){
        float x=17.4f*k-26.7f;
        float s=k==1?1.07f:k==3?.825f:1;
        float y=2.21f-.98f*k;
        float z=k==3?62:k==1?75:72;
        float fan=(k-1.27f)*4.11f;
        float lead=bell((t-.71f+.13f*k)*6.1f);
        float hover=(1.62f+.94f*k)*sinf(3.4f*t+phase+.73f*k);
        float press=k==0?hit:0;
        if(pad&&k==0){
            hand.shape(k,u,{x,y,z},{x-1,y-1,z+31},
                      {x-1,-6-2*flick,z+49},{x-1.7f,-15.4f-2*flick,z+64});
            continue;
        }
        // Solve the last two segments on one forward arc. Moving
        // the tip straight down used to double the last joint back
        // over the nail on a sustained trackpad gesture.
        float height=pad?-9.48f+.38f*hover+.92f*k:-10.3f+.62f*hover+lead*3.46f-press*7.36f;
        float arch=(pad?10.78f:7.31f)-.84f*k+.54f*hover-press*4.95f;
        float a=31*s,b=20.47f*s,c=15.99f*s;
        float hinge=(pad?.443f:.375f)+.023f*k-.047f*press;
        float pitch=asinf(std::clamp((y+arch-height)/hypotf(b+c*cosf(hinge),c*sinf(hinge)),-.88f,.88f))
                    -atan2f(c*sinf(hinge),b+c*cosf(hinge));
        float first=z+root(a*a-arch*arch-sq(.44f*fan));
        float second=first+b*cosf(pitch);
        hand.shape(k,u,{x,y,z},{x+fan*.44f,y+arch,first},
                    {x+fan*.791f,y+arch-b*sinf(pitch),second},
                    {x+fan,height,second+c*cosf(pitch+hinge)});
    }
    hand.shape(4,u,{-21,-5,11},{-34,-11,33},{-48,-15+soft,52},{-59,-16+soft,69});
}

inline void atEdge(Gesture& hand,float u,float t,float phase){
    float lap=ss(695,562,hand.wrist.o.y);
    Frame rest=Frame::look({-466-83*lap,655+25*lap,-104},V{.89f,0,.46f});
    rest.o+=V{-153*lap,32+284*lap,0}*sinf(u*pi);
    hand.solve(rest,u,{-1,-1,-1});
    hand.rest(hand.wrist,u);
    for(int k=0;k<4;k++){
        float roll=u*(.5f+.5f*cosf(t*2.71f+phase+k))*(k==0?3.57f:1.21f);
        hand.finger[k][2].xyz+=Y*roll;
        hand.finger[k][3].xyz+=Y*(roll*1.17f);
    }
}

inline void seat(Take& take){
    int n=int(take.frames.size());
    auto leaning=[&](int i){
        const auto& p=take.frames[i].actor[JUNE];
        if(!p.visible||p.bone[HIPS].o.y>502)return false;
        auto& w=p.bone[WRIST_L];
        return len(w.z-V{.85f,-.08f,.52f})<.144f&&w.y.z<-.31f;
    };
    vector<Pose> original;
    for(auto& x:take.frames)original.push_back(x.actor[JUNE]);
    for(int i=0;i<n;){
        if(!leaning(i)){++i;continue;}
        int a=i;
        while(i<n&&leaning(i))++i;
        int b=i;
        if(b-a<21)continue;
        auto where=place(take.frames[(a+b)/2],take.id);
        float phase=fmodf(1.7f*take.id.back()+a*.329f,5.91f);
        int start=std::max(a-9,0),end=std::min(n-1,b+8);
        int ease=std::min((b-a)/2,where==CUP?19:12);
        for(int j=start;j<=end;j++){
            auto& action=take.frames[j];
            auto& pose=action.actor[JUNE];if(!pose.visible)continue;
            float u=(a==0?1:ss(start,a+ease,j))*(b==n?1:ss(end,b-ease,j));
            // Blend from the neighbouring action, rather than tracking
            // the old airborne palm through the approach. Reorient the
            // complete wrist and knuckles together, with a separate
            // elbow arc. The pose filter rolls the change of direction.
            if(u<1){
                auto& anchor=original[j<(a+b)/2?start:end];
                if(anchor.visible){
                    pose.bone[ELBOW_L]=anchor.bone[ELBOW_L];
                    pose.bone[WRIST_L]=anchor.bone[WRIST_L];
                    for(int k=0;k<5;k++)for(int d=0;d<4;d++)
                        pose.finger[0][k][d]=anchor.finger[0][k][d];
                }
            }
            float t=float(j-a)/take.fps;
            Gesture hand(pose,0);
            if(where==EDGE)atEdge(hand,u,t,phase);
            else if(where==CUP)aroundMug(hand,action.prop[MUG2].model.o,u,t,phase);
            else{
                float hit=0;
                if(where==KEYS&&a==0){
                    float lead=take.id=="04"?.763f:1.337f;
                    hit=bell((t-lead)*15.6f)+.91f*bell((t-lead-.43f)*16.3f);
                }
                notebook(hand,action.prop[LAPTOP].model,where,u,t,phase,hit);
            }
        }
    }
}
} // namespace tableActing
} // namespace jf
