#pragma once
// A whole performer: the fitted body's skin where it shows, the hung clothes, shoes, hands, face and hair.
#include "wear.hpp"
#include "../june-felix/wardrobe.hpp"

namespace jf::figure {
// The neck and the top of the chest, from the anatomical body.
inline void throat(Mesh& g,const Body& b,const Rig& rig,const Costume& c){
    struct Part {vector<int> vert,tri;vector<V> at;};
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
            for(int i:part.vert)part.at.push_back(b.skin[i]);
            // A child's throat is smooth: no Adam's apple and no cords.
            if(b.who==ADA)for(int round=0;round<30;round++){
                vector<Q> sum(part.at.size(),Q{});vector<int> open(part.at.size(),0);
                for(size_t t=0;t<part.tri.size();t+=3)for(int j=0;j<3;j++){int p=part.tri[t+j],q=part.tri[t+(j+1)%3];sum[p]+=four(part.at[q],1);sum[q]+=four(part.at[p],1);open[p]++;open[q]--;}
                for(size_t i=0;i<part.at.size();i++){V o=part.at[i];if(!open[i]&&sum[i].w>3.5f)part.at[i]=mix(o,sum[i].xyz/sum[i].w,.55f*ss(low+8*k,low+45*k,o.y));}
            }
        }
    }
    size_t n=part.vert.size();vector<V> p(n),m(n,V{});
    for(size_t i=0;i<n;i++){int k=part.vert[i];p[i]=rig.at(part.at[i],&b.bone[4*k],&b.weight[4*k]);}
    for(size_t t=0;t<part.tri.size();t+=3){
        int i=part.tri[t],j=part.tri[t+1],k=part.tri[t+2];V d=cross(p[j]-p[i],p[k]-p[i]);m[i]+=d;m[j]+=d;m[k]+=d;
    }
    const Frame head=c.head;const float scale=dot(head.y,head.y),gap=c.face.jawDrop()+(c.elder?11.83f:c.kid?-8.39f:0.f);
    Whole piece(g);uint32_t base=uint32_t(g.v.size());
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
    if(who==ADA){ // the schoolbag swings a little behind the straps, which are part of the cardigan
        Scope frame(g,p.bone[CHEST]),pack(g,Frame{V{p.lagX*.825f,-50+p.lagY*.73f,-142}}.turn(Z,p.lagX*.012f));
        Satchel(g).pack();
    }
    Scope skull(g,c.head);
    Groom(c.face,g,p.fringe,p.knot).portrait(lips);
}
// The kitchen, as far as clothes can touch it (apartment.hpp: table, chair).
inline vector<Slab> kitchen(const Action& a){
    vector<Slab> all{{Frame{{0,-100,0}},{9000,100,9000}},{Frame{{0,611,0}},{550,19,390}},{Frame{{0,557,324}},{485,38,14}},{Frame{{0,557,-324}},{485,38,14}},
                     {Frame{{470,557,0}},{16,38,331}},{Frame{{-470,557,0}},{16,38,331}}};
    for(auto& c:a.chair){
        Frame f=Frame{{c.x,0,c.y}}.turn(Y,c.z);
        auto part=[&](V o,V half,float tip=0){Frame at=f;at.o=f.at(o);all.push_back({at.turn(X,tip),half});};
        part(V{0,379,0},V{214,21,205});part(V{0,560,-200},V{130,170,14},.21f);part(V{0,762,-228},V{215,60,19});
    }
    return all;
}
// One performer through a whole film.
struct Filmed {
    const Take& take;int who;
    std::unique_ptr<Dresser> dresser;
    vector<int> since; // the first frame of the unbroken stretch each frame belongs to
    Filmed(const Take& t,int j):take(t),who(j){
        for(int i=0;i<int(t.frames.size());i++){
            auto& p=t.at(i).actor[j];
            bool on=i&&p.visible&&t.at(i-1).actor[j].visible&&len(p.bone[HIPS].o-t.at(i-1).actor[j].bone[HIPS].o)<140;
            since.push_back(on?since.back():i);
        }
    }
    void build(Mesh& g,int i,LipRows* lips){
        if(!dresser)dresser=std::make_unique<Dresser>(Look::everyday(Role(who)));
        auto& body=dresser->look.body;
        auto film=[&](int f){return body.fit(take.at(f).actor[who]);};
        auto& x=dresser->at(i,since[i],film,kitchen(take.at(i)));
        figure::build(g,Role(who),film(i),*dresser,x,lips);
    }
};
} // namespace jf::figure
