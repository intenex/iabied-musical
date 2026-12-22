#pragma once
// A whole performer: the fitted body's skin where it shows, the hung clothes, shoes, hands, face and hair.
#include "wear.hpp"
#include "../june-felix/wardrobe.hpp"

namespace jf::figure {
// The neck and the top of the chest, from the anatomical body.
inline void throat(Mesh& g,const Body& b,const Rig& rig,const Costume& c){
    struct Part {vector<int> vert,tri;};
    static Part all[4];static std::mutex gate;
    Part& part=all[b.who];
    {
        std::lock_guard<std::mutex> hold(gate);
        if(part.vert.empty()){
            float k=len(b.bind[NECK].o-b.bind[CHEST].o)/156.f,low=b.bind[CHEST].o.y+5*k;
            vector<int> id(b.skin.size(),-1);
            for(size_t t=0;t<b.tri.size();t+=3){
                bool in=true;for(int j=0;j<3;j++){V p=b.skin[b.tri[t+j]];in&=p.y>low&&fabsf(p.x)<112*k;}
                if(!in)continue;
                for(int j=0;j<3;j++){int i=b.tri[t+j];if(id[i]<0){id[i]=int(part.vert.size());part.vert.push_back(i);}part.tri.push_back(id[i]);}
            }
        }
    }
    size_t n=part.vert.size();vector<V> p(n),m(n,V{});
    for(size_t i=0;i<n;i++){int k=part.vert[i];p[i]=rig.at(b.skin[k],&b.bone[4*k],&b.weight[4*k]);}
    for(size_t t=0;t<part.tri.size();t+=3){
        int i=part.tri[t],j=part.tri[t+1],k=part.tri[t+2];V d=cross(p[j]-p[i],p[k]-p[i]);m[i]+=d;m[j]+=d;m[k]+=d;
    }
    const Frame head=c.head;const float scale=dot(head.y,head.y),gap=c.face.jawDrop()+(c.elder?11.83f:c.kid?-8.39f:0.f);
    uint32_t base=uint32_t(g.v.size());
    for(size_t i=0;i<n;i++){
        V q=head.local(p[i])/scale;
        // The jaw shades the throat.
        float chin=len((q-V{0,(c.who==JUNE?-64.3f:c.who==FELIX?-78.6f:-75.3f)-gap,46.6f})*V{.79f,1,.961f})-30;
        float jaw=len((q-V{0,-49.f-gap*.65f,13.f})*V{.702f,1,.844f})-46;
        float cover=ss(63,-6,std::min(chin,jaw)),inside=ss(23,-3,std::min(chin,jaw));
        V colour=c.face.complexion*.93f*(vec(1.f)-(cover*V{.17f,.22f,.26f}+inside*V{.07f,.09f,.10f}));
        if(c.who==JUNE)colour*=V{1.026f,1.047f,1.063f};
        V o=b.skin[part.vert[i]];
        g.v.push_back(Vertex(p[i],Paint(colour,SKIN,.63f),Q{o.x+o.z,o.y,0,cover},unit(m[i])));
    }
    for(int t:part.tri)g.tri.push_back(base+t);
}
// `p` is already fitted to the body (Body::fit).
inline void build(Mesh& g,Role who,const Pose& p,Dresser& d,const vector<vector<V>>& x,LipRows* lips=nullptr){
    const Body& body=d.look.body;
    Costume c(g,who,p);
    c.w=len(body.rest[UPPER_L]-body.rest[UPPER_R])/334.f*.93f;
    const Rig rig(body,p);
    d.draw(g,rig,x);
    if(!getenv("NOTHROAT"))throat(g,body,rig,c);
    for(int i=0;i<2;i++){
        {Scope foot(g,p.bone[i?FOOT_R:FOOT_L]);Footwear{g,who,i?-1:1}.build();}
        Hand(g,p,c.face,c.w,i).build(nullptr);
    }
    Scope skull(g,c.head);
    Groom(c.face,g,p.fringe,p.knot).portrait(lips);
}
} // namespace jf::figure
