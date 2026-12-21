#pragma once
#include "performance.hpp"

namespace jf {
inline float ankleHeight(Role r){
    return r==FELIX?82.5f:r==JUNE?78.1f:r==OKAFOR?79.2f:56.f;
}

// Local shoe last, mounted at the ankle. The lower ring defines the
// contact for the gait solve. The toe curls up clear of the floor.
struct Footwear {
    Mesh& g;
    Role who;
    int sign;
    void build(){
        float k=ankleHeight(who)/78.1f;
        Scope sole(g,Frame{{},X*k,Y*k,Z*k});
        bool child=who==ADA,boot=who==JUNE,slipper=who==OKAFOR;
        Paint hide(boot?0x563c36:slipper?0x865746:child?0xb64435:0x363a4a,
                   boot?MATTE:slipper?VELVET:CLOTH,boot?.42f:.74f);
        Paint foxing(boot?0x372c2b:slipper?0x503b36:child?0xe6d6b6:0xb39a73,MATTE,.63f);
        Paint welt(boot?0x936449:slipper?0x704c3b:child?0xf3e4ce:0xd1bd9a);
        Paint thread(boot?0x946c59:slipper?0xb7916f:child?0xe7d3bc:0x83808a);
        Paint fleece(0xd8bc94,KNIT,.8f);
        auto rim=[&](float a){
            float c=cosf(a),s=sinf(a);
            float z=39+108*c*(1+.077f*sq(s));
            float x=s*(46+9.3f*bell((z-105)/52)+7*bell((z+30)/38)+9*sq(c));
            float rise=8.5f*ss(99,146,z)+2*ss(-42,-69,z);
            float arch=ss(2,-20,-sign*x)*bell((z-16)/51);
            return V{x-sign*(3.41f*ss(37,135,z)+3.8f*arch),-78.1f+rise,z};
        };
        auto soleEdge=[&](float u,float t){
            float a=u*tau;
            auto p=rim(a);
            float roll=.090f*bell(t/.105f)+.051f*ss(.78f,1,t);
            float arch=(boot?7.4f:2.9f)*bell((p.z-7)/36)*(1-t);
            return p-unit(V{sinf(a),0,cosf(a)})*(roll*48)+Y*(16*t+arch);
        };
        g.patch(48,11,[&](float u,float t){
            return Vertex(soleEdge(u,t),t>.78f?welt:foxing,Q{u*530,t*16,0,0});
        },true);
        g.patch(48,5,[&](float u,float t){
            return Vertex(mix(V{0,-77.89f,40},soleEdge(u,0),t),foxing.tint(.82f));
        },true);
        // The vamp climbs steeply towards the laces, falling away over
        // the toe. Keep the heel higher on June's zip-side ankle boots.
        auto upper=[&](float a,float t){
            V p=rim(a);
            float z=p.z;
            float toe=ss(34,142,z),heel=ss(32,-39,z);
            float y=boot?31:slipper?-8:13;
            float lip=boot?2:slipper?-14:6;
            V hole=V{(boot?45.f:42.f)*sinf(a),y+lip*sq(cosf(a)),(boot?50.f:45.f)*cosf(a)-(boot?2.f:6.f)};
            float r=ss(.025f,1,t);
            V at=mix(p+Y*13,hole,r);
            float bulge=11*sinf(pi*t);
            at.x+=sinf(a)*bulge*(.695f-.239f*heel);
            at.y+=bulge*(.92f-.83f*toe)+2.4f*sinf(7*a+.98f)*sq(t);
            at.z+=cosf(a)*bulge*(.679f-.48f*heel);
            // The toe box needs real clearance all the way to its
            // leading seam. Flattening an ellipsoid here gives a point.
            float top=profile((const P[]){{0,-56.6f},{.098f,-38.5f},{.226f,-29.5f},
                        {.411f,-25.1f},{.591f,-17.8f},{.762f,boot?6.1f:-1.6f},{1,y+lip}},t);
            at.y=mix(at.y,top,toe*(1-ss(.77f,.97f,t)));
            at.z+=toe*4.2f*bell((t-.171f)/.118f)*ss(0,.12f,t);
            at.x*=1+.044f*toe*bell((t-.16f)/.17f);
            at.xz-=V{sinf(a),0,cosf(a)}.xz*(2.19f*sq(1-t));
            return at;
        };
        g.patch(56,26,[&](float u,float t){
            auto point=upper(u*tau,t);
            float tongue=ss(.59f,.491f,std::min(u,1-u)*tau);
            float dark=boot||slipper?0.f:tongue*ss(.399f,.48f,t);
            return Vertex(point,hide.tint(1-.26f*ss(.954f,1,t)-.224f*dark),Q{u*537,t*150,0,0});
        },true);
        auto seam=[&](float f,float t,float radius,Paint paint){
            g.tube(58,7,[&](float s){return four(upper(tau*s,t)+Y*f,radius);},paint);
        };
        g.tube(54,7,[&](float u){return four(soleEdge(u,.957f),1.93f);},welt);
        seam(0,.945f,slipper?6.8f:3.24f,slipper?fleece:hide.tint(1.23f));
        g.oval({0,-1,-6},{42,48,46},Paint(slipper?0x705854:0x262937,JERSEY),26,16);
        for(int j=0;j<69;j++){
            auto a=soleEdge(j/69.f,.796f),b=soleEdge((j+.67f)/69,.796f);
            g.rod(a,b,.855f,thread,5);
        }
        if(slipper){
            // Rolled shearling at the instep.
            g.tube(31,11,[&](float u){
                float a=(u-.5f)*2.912f;
                return four(upper(a,.758f),8.4f+1.46f*sinf(21*a));
            },fleece,Y,.927f);
            return;
        }
        for(int s:{-1,1}){
            g.tube(24,6,[&](float t){
                return four(upper(s*(2.49f-.41f*t),.12f+.819f*t),.95f);
            },thread);
        }
        auto edge=[&](float u){
            auto p=upper((u-.5f)*2.22f,.403f-.144f*sq(2*u-1));
            return p+Y*.26f;
        };
        g.tube(32,6,[&](float t){return four(edge(t),.92f);},hide.tint(.771f));
        for(int j=0;j<30;j++){
            auto p=edge(j/30.f),q=edge((j+.57f)/30);
            g.rod(p+Z*1.18f,q+Z*1.18f,.55f,thread.tint(.881f),5);
        }
        if(boot){
            g.patch(16,15,[&](float u,float t){
                V p=upper(sign*(1.439f+.737f*u+.096f*t),.32f+.591f*t);
                return Vertex(p+X*(1.32f*sign),hide.tint(.716f),Q{u*49,t*97,0,0});
            });
            g.curve({Q{0,7,-54,5},Q{0,41,-61,4},Q{0,55,-48,4},Q{0,29,-42,4}},hide.tint(1.26f),16,8,X,1.52f);
            return;
        }
        // Lace bridges and metal eyelets follow the changing slope of
        // the tongue. Each crossing is slightly staggered over the last.
        Paint lace(child?0xf0e8ce:0x887e73,JERSEY);
        for(int j=0;j<5;j++)for(int s:{-1,1}){
            float t=.469f+.078f*j;
            auto eye=[&](int n,float v){return upper(n*.504f,v)+V{n*1.4f,2,1.6f};};
            V p=eye(s,t);
            g.oval(p,{4.2f,3.8f,4.117f},Paint(0x776052,BRASS),12,7);
            g.tube(12,6,[&](float f){
                float v=t+f*.076f;
                auto pt=upper(s*(1-2*f)*.504f,v);
                return four(pt+V{1.1f*s*(1-2*f),3+2*sinf(pi*f)+s*.62f,2.7f},1.85f);
            },lace,Y,.754f);
        }
        V base=upper(0,.821f)+Y*4+Z*5;
        g.oval(base,{6.9f,4.6f,5.8f},lace,14,9);
        for(int s:{-1,1}){
            auto local=[&](V p){return four(base+p*V{float(s),1,1}+X*(.186f*p.y),1.75f);};
            g.curve({local(V{1,1,1}),local(V{19,4,5}),local(V{32,3,-2}),
                     local(V{27,7,-8}),local(V{5,4,-3})},lace,18,7,Y,.73f);
            g.curve({local(V{0,0,0}),local(V{14,1,6}),local(V{24,-8,12}),
                     local(V{34,-24,18})},lace,13,7,Y,.79f);
        }
    }
};

// The west hallway, parquet, both rugs and common landing are at
// different heights. Sample the actual soles, including the inside
// edge on the turn through the door and both sides of the heel.
struct SoleSurface {
    vector<V> sole[2];
    explicit SoleSurface(Role role){
        for(int j=0;j<2;j++){
            Mesh local;
            Footwear{local,role,j?-1:1}.build();
            for(auto& v:local.v)if(v.p.y< -ankleHeight(role)+18)sole[j].push_back(v.p.xyz);
        }
    }
    static float elevation(V p){
        if(p.x>2583.5f)return -8;
        if(p.x< -2583.5f)return -7;
        if(fabsf(p.x-1887)<236.39f&&fabsf(p.z+608)<457.89f)return 12.5f;
        V q=rot(p-Z*23,Y,-.02f);
        if(fabsf(q.x)<1107.42f&&fabsf(q.z)<894.31f)return 3.5f;
        return -2.5f;
    }
    float gap(Frame foot,int side)const{
        float low=1e5f;
        for(V p:sole[side]){
            V w=foot.at(p);
            low=std::min(low,w.y-elevation(w));
        }
        return low;
    }
};
} // namespace jf
