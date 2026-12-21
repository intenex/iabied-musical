#pragma once
#include "performance.hpp"

namespace jf {
// The guide rig chooses the high brow from the side of the camera.
// A turn through the lens can move that accent across the forehead
// in one frame. Keep the side of the stronger stroke until the brow
// relaxes. A deliberate change through neutral is still two gestures.
inline void carryAccent(vector<Expression>& face){
    int n=int(face.size());
    auto arch=[&](int i){return face[i].arch;};
    for(int i=1;i<n;i++){
        if(arch(i)*arch(i-1)>=0||fabsf(arch(i)-arch(i-1))<.191f)continue;
        int a=i-1,b=i;
        while(a>0&&i-a<10&&fabsf(arch(a-1))>.033f)--a;
        while(b+1<n&&b-i<9&&fabsf(arch(b+1))>.033f)++b;
        // If either side continues into a longer expression, ease
        // through the change in the muscle pass below. Cutting an
        // arbitrarily long hold here would introduce another switch.
        if(i-a==10||b-i==9)continue;
        float side=0;
        for(int j=a;j<=b;j++)side+=arch(j)*fabsf(arch(j));
        for(int j=a;j<=b;j++)face[j].arch=copysignf(fabsf(arch(j)),side);
        i=b;
    }
}

// A brow can lead a stress, the lower lids and cheeks take weight
// later. Work on the acting channels before adding articulation. Keep
// consonants, gaze, and the closures of individual blinks independent.
inline void phraseFace(Take& take,Role who){
    if(take.id=="20")return;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    int n=int(take.frames.size());
    for(int start=0;start<n;){
        if(!pose(start).visible){start++;continue;}
        vector<Expression> face;
        while(start+int(face.size())<n&&pose(start+int(face.size())).visible)
            face.push_back(pose(start+int(face.size())).e);
        carryAccent(face);
        int count=int(face.size());
        for(int i=0;i<count;i++){
            auto& e=pose(start+i).e;
            auto sample=[&](int k)->const Expression&{return face[std::clamp(i+k,0,count-1)];};
            auto stroke=[&](float Expression::*channel,float width,float lead){
                float total=0,sum=0,center=face[i].*channel;
                int radius=width>3?8:5;
                for(int k=-radius;k<=radius;k++){
                    float w=bell((k-lead)/width);
                    sum+=(sample(k).*channel-center)*w;
                    total+=w;
                }
                e.*channel=center+sum/total;
            };
            stroke(&Expression::inner,2.28f,.61f);
            stroke(&Expression::outer,2.17f,.29f);
            stroke(&Expression::arch,3.52f,.17f);
            stroke(&Expression::knit,1.97f,-.32f);
            stroke(&Expression::wide,2.14f,.22f);
            stroke(&Expression::droop,1.71f,-.21f);
            stroke(&Expression::squint,1.65f,-.49f);
            stroke(&Expression::smile,1.89f,.02f);
            stroke(&Expression::wry,1.55f,.53f);
            stroke(&Expression::cheek,2.17f,-.78f);
            // A short fragment of the old blink can survive under a
            // new eyeline. Give every peak a downstroke and a slower
            // opening, including a partial blink. Preserve closed lids.
            for(int k=-3;k<=2;k++){
                float w=ss(k<0?3.21f:2.48f,0.f,float(std::abs(k)));
                e.blink=std::max(e.blink,sample(k).blink*w);
            }
            // Two strokes on the same turn can overlap. Don't flash
            // a sliver of iris for one frame between full closures.
            // Leave partial blinks and the little laugh squints alone.
            float before=std::max(sample(-2).blink,sample(-1).blink);
            float after=std::max(sample(1).blink,sample(2).blink);
            float held=std::min(before,after);
            if(e.blink>.52f&&held>.96f)e.blink=std::max(e.blink,held);
        }
        start+=count;
    }
}
} // namespace jf
