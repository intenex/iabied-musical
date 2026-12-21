#pragma once
#include "face.hpp"

namespace jf {
// The centred derivative of a closing and a releasing frame can be
// nonzero on the frame in between, even though the lips are pressed
// together. Work in the rotating head, preserving the motion of the
// pair as a whole. Only limit the motion that would break the seal.
struct LipShutter {
    Frame before,now,after;
    V correction(V delta,V speed)const{
        // A fixed offset on the skull has this exact centred velocity.
        // The three frames here are unit bone axes, before portrait scale.
        V local={dot(delta,now.x),dot(delta,now.y),dot(delta,now.z)};
        V rigid=.5f*(after.dir(local)-before.dir(local));
        V relative=speed-rigid;
        float gap=local.y;
        // The shutter reaches at most half a frame to either side.
        // Keep a little clearance for the curvature of a head turn.
        float limit=2*fmaxf(gap-.035f,0.f);
        float rate=dot(relative,now.y);
        V change=now.y*(std::clamp(rate,-limit,limit)-rate);
        // Where the surfaces coincide, carry the same depth and lateral
        // motion too. The free edge can slide again as the mouth opens.
        return .5f*mix(-relative,change,ss(.026f,.536f,len(delta)));
    }
};

// Offsets belong to the individual actor, before the body buffers are
// concatenated. The second copy of the rim starts the inside of the
// mouth. The last rows of that lining meet the two ends of the back wall.
struct LipRows {
    size_t top=0,wall=0;
    static constexpr int pitch=Head::sections+1;
    static constexpr int columns=Head::commissureSpans+1;
    static constexpr int depth=Head::liningSpans+1;
    void expose(const Mesh& mesh,vector<V>& speed,size_t base,const LipShutter& head)const{
        if(!top)return;
        auto change=[&](size_t a,size_t b){
            V delta=mesh.v[a].p.xyz-mesh.v[b].p.xyz;
            return head.correction(delta,speed[a]-speed[b]);
        };
        for(int i=0;i<columns;i++){
            size_t upper=base+top+i,lower=upper-pitch;
            V shift=change(upper,lower);
            for(int j=0;j<20;j++)speed[upper+j*pitch]+=shift*ss(20,0,j);
            for(int j=0;j<14;j++)speed[lower-j*pitch]-=shift*ss(14,0,j);

            size_t back=base+wall+i;
            for(int j=0;j<depth;j++){
                size_t low=back+(3+j)*columns,high=low+depth*columns;
                // At the rim the lining and skin must move together.
                V lining=j?change(high,low):shift;
                speed[high]+=lining;
                speed[low]-=lining;
                if(j==depth-1){
                    speed[back+2*columns]+=lining;
                    speed[back]-=lining;
                }
            }
        }
    }
};
} // namespace jf
