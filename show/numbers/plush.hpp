#pragma once
// The captains of No. 06: soft round aliens who can answer any question about nests at once, and whose hearts are elsewhere.
// They're kind, clever and busy. Same acting engine as the birds (a Part with Ada's proportions, fledged), another body on it.
#include "bird.hpp"

namespace jf::numbers {
struct Fur {
    unsigned coat,belly,tip,pad,iris;
    int eyes=2;          // 1, 2 or 3
    int ears=0;          // 0 two feelers with a lamp at the end, 1 long soft ears, 2 small horns and a tuft
    unsigned wool=0x2a3560;
    Plumage under{};     // only how round it is, for the wings-clear-of-the-belly rule
};
const Fur MINT{.coat=0x5fb59a,.belly=0xe9f2d6,.tip=0xbfe8cf,.pad=0xe88f7a,.iris=0x7a55b8,.eyes=1,.ears=0,.wool=0x2a3560,.under{.stout=1.06f}};
const Fur PEACH{.coat=0xe89a78,.belly=0xfbe6cc,.tip=0xffd2b0,.pad=0x6f5a9a,.iris=0x2f8f8a,.eyes=3,.ears=2,.wool=0x6a2f58,.under{.stout=1.06f}};
const Fur IRIS{.coat=0x8a86cf,.belly=0xeae4f6,.tip=0xc7c4f2,.pad=0xe6b35c,.iris=0xc9892a,.eyes=2,.ears=1,.wool=0x245a58,.under{.stout=1.06f}};

struct Plush:Bird {
    const Fur& f;bool cap=true;
    Plush(Mesh& mesh,const Pose& pose,const Fur& look,float time,float s):Bird(mesh,pose,look.under,time,s),f(look){head.o=pose.bone[HEAD].at({0,66,14});}
    V coat(float up,float front,float k)const{ // up: 0 at the feet, 1 at the crown
        V r=mix(rgb(f.coat),rgb(f.belly),ss(.45f,.85f,front)*ss(.98f,.70f,up)*ss(-.02f,.10f,up));
        return mix(r,rgb(f.tip),.35f*ss(.75f,1.f,up))*(1+.10f*k);
    }
    // Tufts of fur over any round form.
    void tuft(V at,V flow,V n,float l,float w,V col,float k){vane(at-n*4.f,flow+n*(.34f+.10f*k),n,l,w,col*.82f,col*(1.10f+.06f*k),.20f,.04f,4,4,.74f,true);}
    static constexpr float SX=176,SY=158,SZ=158;
    void trunk(){ // a gumdrop: belly and head in one
        R=rings();
        g.patch(44,30,[&](float u,float v){float a=u*tau;V q=skin(v,a)-out(v,a)*8.f;Vertex x(q,Paint(coat(v*.6f,.5f+.5f*cosf(a),0)*.78f,VELVET,.9f),Q{q.x,q.y,3,0});x.n.xyz=out(v,a);return x;},true);
        Dice d{uint32_t(661+seed*41)};d();
        for(int j=0;j<27;j++){const float v=.02f+.93f*j/27;const int n=j<2?34:86;for(int i=0;i<n;i++){
            float jig=d.sym(),k=d.sym(),a=(i+(j&1)*.5f+.4f*jig)/n*tau,vv=v+.016f*k;V at=skin(vv,a),down=unit(at-skin(std::min(1.f,vv+.03f),a)),o=out(vv,a);
            tuft(at,down+cross(o,down)*(.25f*d.sym()),o,52*(1+.28f*k),9.5f,coat(vv*.6f,.5f+.5f*cosf(a),k),jig);}}
    }
    V eyeSpot(int i)const{ // where each eye sits
        if(f.eyes==1)return {0,14,104};
        if(f.eyes==3)return i==1?V{0,64,96}:V{(i-1)*66.f,2,108};
        return {i?-62.f:62.f,14,104};
    }
    float eyeSize(int i)const{return f.eyes==1?70:f.eyes==3?(i==1?36:42):48;}
    V dome(V n)const{return {n.x*SX,n.y*SY,n.z*SZ};}
    void crown(){
        Scope local(g,head);
        g.patch(44,30,[&](float u,float v){float a=u*tau,b=(v-.5f)*pi;V n{sinf(a)*cosf(b),sinf(b),cosf(a)*cosf(b)};V q=dome(n)-n*8.f;Vertex x(q,Paint(coat(.62f+.38f*(n.y*.5f+.5f),.5f+.5f*n.z,0)*.80f,VELVET,.9f),Q{q.x,q.y,3,0});x.n.xyz=n;return x;},true);
        Dice d{uint32_t(7019+seed*17)};d();const int N=2300;
        for(int i=0;i<N;i++){
            float z=-1+2*(i+.5f)/N,a=i*2.39996323f,r=sqrtf(1-z*z);V n{r*cosf(a),r*sinf(a),z};float k=d.sym(),k2=d.sym(),k3=d.sym();
            if(n.y<-.80f)continue;V q=dome(n);float open=1;
            for(int e=0;e<f.eyes;e++){V c0=eyeSpot(e);float s=eyeSize(e);if(q.z>10)open=std::min(open,ss(s*.84f,s*1.10f,hypotf(q.x-c0.x*1.12f,q.y-c0.y*1.05f)));}
            V away=unit(V{0,.05f,1}),flow=unit(n*dot(n,away)-away);flow=unit(flow+V{0,-.7f,0}+n*(.7f*n.y));flow=unit(flow+cross(n,flow)*(.35f*k3));
            tuft(q,flow,n,mix(46.f,24.f,ss(-.1f,.8f,n.z))*(1+.28f*k)*mix(.02f,1.f,open),7.5f,coat(.62f+.38f*(n.y*.5f+.5f),.5f+.5f*n.z,k),k2);
        }
        for(int e=0;e<f.eyes;e++){V at=eyeSpot(e);const float s=f.eyes==1?0:at.x>1?1.f:at.x<-1?-1.f:0.f;eye(s,at,eyeSize(e),unit(V{s*.34f,f.eyes==3&&e==1?.42f:.02f,1}),mix(rgb(f.coat),rgb(f.tip),.4f)*.92f);}
        // a small felt mouth and two warm cheeks
        const auto& e=p.e;const float open=sat(e.jaw*1.2f+.35f*e.wide),smile=.30f+.7f*e.smile-e.frown,w=30+10*e.smile,y=-58;
        auto on=[&](float x,float h,float lift){V n=unit(V{x/SX,h/SY,.86f});V q=dome(n);return q+n*lift;};
        g.tube(28,8,[&](float u){float x=(2*u-1)*w;return four(on(x,y+smile*17*(sq(x/w)-.45f)+4*e.wry*x/w,8),4.2f*(.45f+.55f*sinf(pi*u)));},Paint(0x3a2030,MATTE,.6f),Z);
        g.oval(on(0,y-9-9*open,3),{18*open+.01f,15*open+.01f,7},Paint(0x6a2438,MATTE,.6f),20,10);
        for(float s:{-1.f,1.f})g.oval(on(s*88,-34+6*e.cheek,-3),{21,13,9},Paint(mix(rgb(f.coat),rgb(f.pad),.55f),VELVET,.9f),20,10);
        // brows: one soft tuft over each eye
        for(int k=0;k<f.eyes;k++){V at=eyeSpot(k);const float s=f.eyes==1?0:at.x>1?1.f:at.x<-1?-1.f:0.f,r=eyeSize(k);for(int j=0;j<5;j++){float q=j/2.f-1;V n=unit(V{(at.x+q*r*.6f)/SX,(at.y+r*(1.10f-.16f*q*q)+10*e.wide+9*e.arch-7*e.knit+s*q*11*(e.outer-e.inner))/SY,.70f});tuft(dome(n)+n*6.f,V{q>0?1.f:-1.f,.5f,0},n,30,7,rgb(f.coat)*.58f,0);}}
        ears();if(cap)hat();
    }
    void ears(){
        for(float s:{-1.f,1.f}){
            const float bob=.05f*sinf(t*1.6f+s+seed),lift=.35f*raise;
            if(f.ears==0){V a=dome(unit(V{s*.36f,.90f,.10f})),b=a+V{s*26,74,-4},c0=b+V{s*(34+60*bob),44+20*lift,8};g.curve({four(a-V{0,16,0},9),four(b,6.5f),four(c0,5)},Paint(rgb(f.coat)*.9f,VELVET,.8f),16,10);g.oval(c0,{17,17,17},Paint(rgb(f.tip)*1.05f,MATTE,.4f),18,12);lit(c0,17,rgb(f.tip),.8f+.25f*sinf(t*2.1f+s));}
            else if(f.ears==1){V a=dome(unit(V{s*.66f,.66f,-.05f}));V b=a+V{s*(92+20*lift),18+70*lift,-10},c0=b+V{s*(58+80*bob),-120+90*lift,6};g.curve({four(a-V{s*20.f,10,0},24),four(mix(a,b,.6f)+Y*18.f,34),four(b,38),four(c0,23),four(c0+V{s*6,-20,2},5)},Paint(rgb(f.coat)*.96f,VELVET,.9f),22,14,Z,.42f);g.curve({four(mix(a,b,.7f)+V{0,14,14},14),four(b+V{0,0,16},22),four(c0+V{0,6,11},9)},Paint(mix(rgb(f.belly),rgb(f.pad),.3f),VELVET,.9f),16,10,Z,.3f);}
            else{V a=dome(unit(V{s*.52f,.80f,.02f}));g.curve({four(a-V{0,10,0},17),four(a+V{s*16,34,0},12),four(a+V{s*8,66,6},4),four(a+V{s*5,70,6},1)},Paint(rgb(f.belly)*.95f,MATTE,.45f),16,12);}
        }
    }
    void lit(V at,float r,V rgb_,float k){const size_t from=g.v.size();g.oval(at,{r+1,r+1,r+1},Paint(rgb_,MATTE,.4f),18,12);for(size_t i=from;i<g.v.size();i++)g.v[i].uv=Q{0,0,-4,k};}
    void hat(){ // a captain's knitted cap, a size too small
        Frame at;at.o={26,f.eyes==3?142.f:138.f,-4};at=at.turn(Z,-.16f).turn(X,-.05f);Scope in(g,at);Craft c(g);Paint wool(f.wool,VELVET,.9f);
        {const size_t from=g.v.size();c.spin({0,0,0},{{86,0},{90,16},{88,30},{100,40},{106,58},{94,76},{60,88},{20,93},{0,94}},wool,40);for(size_t i=from;i<g.v.size();i++){auto& q=g.v[i].uv;q=Q{q.x*620,q.y*3,1,0};}}
        c.band({0,14,0},89,7,Paint(0xd9a94e,BRASS,.3f),40,8);
        g.patch(24,6,[&](float u,float v){float a=(u-.5f)*1.9f,r=84+v*46;return Vertex(V{r*sinf(a),6-16*v*v,r*cosf(a)*.98f},Paint(0x15131a,GLAZE,.22f),Q{});},false,-1);
        g.patch(24,6,[&](float u,float v){float a=(u-.5f)*1.9f,r=84+v*46;return Vertex(V{r*sinf(a),3-16*v*v,r*cosf(a)*.98f},Paint(0x15131a,GLAZE,.3f),Q{});});
        g.tube(40,8,[&](float u){float a=u*tau*2.2f,r=2+13*u;return four(V{r*cosf(a),52+r*sinf(a),101-8*fabsf(u-.3f)},2.6f);},Paint(0xe9c069,BRASS,.25f),Z);
    }
    void arm(int i){
        const Frame &shoulder=p.bone[i?UPPER_R:UPPER_L],&elbow=p.bone[i?ELBOW_R:ELBOW_L],&wrist=p.bone[i?WRIST_R:WRIST_L];
        V col=rgb(f.coat);V pa=shoulder.o,pb=elbow.o,pc=wrist.o;
        g.curve({four(pa,50),four(mix(pa,pb,.5f),45),four(pb,39),four(mix(pb,pc,.5f),36),four(pc,31),four(pc+wrist.z*16.f,24)},Paint(col*.80f,VELVET,.9f),24,16);
        Dice d{uint32_t(91+i*7+seed*3)};d();
        for(int j=0;j<17;j++)for(int k=0;k<24;k++){float v=(j+.3f)/17.f;V o=v<.5f?mix(pa,pb,v*2):mix(pb,pc,v*2-1),ax=unit(v<.5f?pb-pa:pc-pb),x=unit(cross(ax,Z),X),y=cross(x,ax);float a=(k+.5f*(j&1)+.3f*d.sym())/24*tau,r=mix(48.f,31.f,v);V n=x*cosf(a)+y*sinf(a);tuft(o+n*r,ax+cross(n,ax)*(.2f*d.sym()),n,44,8.5f,col*(1+.10f*d.sym()),d.sym());}
        // felt mittens: three fingers and a thumb
        Paint felt(mix(col,rgb(f.pad),.72f),VELVET,.9f);V palm=wrist.at({0,-4,44});
        {Scope s(g,Frame{palm,wrist.x,wrist.y,wrist.z});g.oval({0,0,0},{37,21,42},felt,24,16);}
        for(int k:{0,1,3,4}){auto q=[&](int j){return V(p.finger[i][k][j].xyz);};const float r=k==4?14.5f:15.5f;V o=k==4?q(0):mix(q(0),palm,.25f);g.curve({four(o,r),four(q(1),r+1),four(q(2),r),four(q(3),r*.86f),four(q(3)+unit(q(3)-q(2))*7.f,r*.35f)},felt,18,12);}
    }
    void foot(int i){
        const Frame &hip=p.bone[i?THIGH_R:THIGH_L],&knee=p.bone[i?KNEE_R:KNEE_L],&toe=p.bone[i?FOOT_R:FOOT_L];V col=rgb(f.coat);
        g.curve({four(hip.o,84),four(mix(hip.o,knee.o,.6f),76),four(knee.o,64),four(mix(knee.o,toe.o,.6f),56),four(toe.o,50)},Paint(col*.84f,VELVET,.9f),16,18,Z);
        Dice d{uint32_t(47+i*13+seed*5)};d();for(int j=0;j<10;j++)for(int k=0;k<30;k++){float v=(j+.4f)/10;V o=v<.5f?mix(hip.o,knee.o,v*2):mix(knee.o,toe.o,v*2-1),ax=unit(toe.o-hip.o),x=unit(cross(ax,Z)),y=cross(x,ax);float a=(k+.5f*(j&1)+.3f*d.sym())/30*tau;V n=x*cosf(a)+y*sinf(a);tuft(o+n*mix(80.f,52.f,v),ax,n,44,9,col*(1+.10f*d.sym()),d.sym());}
        Scope s(g,toe);g.oval({0,-24,34},{56,34,82},Paint(mix(col,rgb(f.pad),.72f),VELVET,.9f),28,18);
    }
    void whole(){trunk();for(int i:{0,1}){foot(i);arm(i);}crown();}
};
template<class F=void(*)(Mesh&,const Pose&)> void furry(Mesh& g,const Part& part,const Fur& look,float t,F carry=[](Mesh&,const Pose&){}){
    Pose p=part.pose(t);
    if(watching){watching(part,p,t);carry(g,p);return;}
    Plush b(g,p,look,t,part.seed);b.whole();carry(g,p);
}
} // namespace jf::numbers
