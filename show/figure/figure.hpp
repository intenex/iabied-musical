#pragma once
// A whole performer: the fitted body's skin where it shows, the hung clothes, shoes, hands, face and hair.
#include "wear.hpp"
#include "shoes.hpp"
#include "../june-felix/wardrobe.hpp"

namespace jf::figure {
// The skin that shows, from the anatomical body: the neck and the top of the chest, and in some costumes the arms and legs.
struct Bare {vector<V> at;vector<int> tri,part;vector<uint8_t> bone;vector<float> weight;}; // `part`: 1 where a leg wears a stocking
constexpr float ADA_SLIM=.12f,ADA_SLIM_FROM=-.05f,ADA_SLIM_TO=.9f; // how much slimmer her neck is, and where along it that begins and is full
inline const Bare& bare(const Body& b){
    static std::map<const Body*,Bare> all;static std::mutex gate;std::lock_guard<std::mutex> hold(gate);
    auto found=all.find(&b);if(found!=all.end())return found->second;
    Bare& s=all[&b];float k=len(b.bind[NECK].o-b.bind[CHEST].o)/156.f,low=b.bind[CHEST].o.y+5*k;
    if(b.file.has("bare/x")){ // a stage costume says what it leaves bare
        s.at=b.file.points("bare/x");s.tri=b.file.ints("bare/tri");s.part=b.file.ints("bare/part");s.weight=b.file.floats("bare/weight");
        auto& q=b.file["bare/bone"];s.bone.assign(q.bytes.begin(),q.bytes.end());
    }else{
        vector<int> id(b.skin.size(),-1);
        for(size_t t=0;t<b.tri.size();t+=3){
            bool in=true;for(int j=0;j<3;j++){V p=b.skin[b.tri[t+j]];in&=p.y>low&&fabsf(p.x)<112*k;}
            if(!in)continue;
            for(int j=0;j<3;j++){
                int i=b.tri[t+j];
                if(id[i]<0){id[i]=int(s.at.size());s.at.push_back(b.skin[i]);s.part.push_back(0);for(int c=0;c<4;c++){s.bone.push_back(b.bone[4*i+c]);s.weight.push_back(b.weight[4*i+c]);}}
                s.tri.push_back(id[i]);
            }
        }
    }
    // A child's throat is smooth: no Adam's apple and no cords.
    if(b.who==ADA)for(int round=0,all_=b.file.has("bare/x")?90:30;round<all_;round++){
        vector<Q> sum(s.at.size(),Q{});vector<int> open(s.at.size(),0);
        for(size_t t=0;t<s.tri.size();t+=3)for(int j=0;j<3;j++){int p=s.tri[t+j],q=s.tri[t+(j+1)%3];sum[p]+=four(s.at[q],1);sum[q]+=four(s.at[p],1);open[p]++;open[q]--;}
        for(size_t i=0;i<s.at.size();i++){V o=s.at[i];if(!open[i]&&sum[i].w>3.5f)s.at[i]=mix(o,sum[i].xyz/sum[i].w,.55f*ss(low+8*k,low+45*k,o.y));}
    }
    if(b.who==ADA){ // and slender, from just above the collar up into the hair
        const V foot=b.bind[NECK].o,top=b.bind[HEAD].o;
        for(V& o:s.at){
            float t=(o.y-foot.y)/(top.y-foot.y);V middle=mix(foot,top,std::clamp(t,0.f,1.4f));
            float slim=1-ADA_SLIM*ss(ADA_SLIM_FROM,ADA_SLIM_TO,t);
            o.x=middle.x+slim*(o.x-middle.x);o.z=middle.z+slim*(o.z-middle.z);
        }
    }
    return s;
}
inline void skin(Mesh& g,const Body& b,const Rig& rig,const Costume& c){
    const Bare& part=bare(b);
    size_t n=part.at.size();vector<V> p(n),m(n,V{});
    for(size_t i=0;i<n;i++)p[i]=rig.at(part.at[i],&part.bone[4*i],&part.weight[4*i]);
    for(size_t t=0;t<part.tri.size();t+=3){
        int i=part.tri[t],j=part.tri[t+1],k=part.tri[t+2];V d=cross(p[j]-p[i],p[k]-p[i]);m[i]+=d;m[j]+=d;m[k]+=d;
    }
    const Frame head=c.head;const float scale=dot(head.y,head.y),gap=c.face.jawDrop()+(c.elder?11.83f:c.kid?-8.39f:0.f);
    Whole piece(g);uint32_t base=uint32_t(g.v.size());
    for(size_t i=0;i<n;i++){
        if(part.part[i]){V o=part.at[i];g.v.push_back(Vertex(p[i],Paint(c.face.complexion*V{.88f,.83f,.80f},SKIN,.50f),Q{o.x+o.z,o.y,0,0},unit(m[i])));continue;}
        V q=head.local(p[i])/scale;
        // The jaw shades the throat.
        float chin=len((q-V{0,(c.who==JUNE?-64.3f:c.who==FELIX?-78.6f:-75.3f)-gap,46.6f})*V{.79f,1,.961f})-30;
        float jaw=len((q-V{0,-49.f-gap*.65f,13.f})*V{.702f,1,.844f})-46;
        float cover=ss(63,-6,std::min(chin,jaw)),inside=ss(23,-3,std::min(chin,jaw));
        V colour=c.face.complexion*.93f*(vec(1.f)-(cover*V{.17f,.22f,.26f}+inside*V{.07f,.09f,.10f}));
        if(c.who==JUNE)colour*=V{1.026f,1.047f,1.063f};
        V o=part.at[i];
        g.v.push_back(Vertex(p[i],Paint(colour,SKIN,.63f),Q{o.x+o.z,o.y,0,cover},unit(m[i])));
    }
    for(int t:part.tri)g.tri.push_back(base+t);
}
// A child's round head sits on a thin neck, and when she looks up they met at a hard corner, a ball on a post. Under the chin the
// throat now widens in a quarter circle of this radius (mm on the head) until it runs along the skin above it. Where they meet, `seam`
// says which vertex of the face each vertex of the throat takes its colour and its light from, and how far.
constexpr float ADA_FILLET=17,ADA_TUCK=.45f; // the part hidden in the head draws back in over this share of the radius
struct Seam {uint32_t at,from;float w;};
inline vector<Seam> fillet(Mesh& g,const Bare& part,size_t throat,size_t face,const Frame& head){
    const float scale=len(head.y),R=ADA_FILLET*scale;
    const size_t n=part.at.size();
    auto low=[&](V p){return dot(p-head.o,head.y)/(scale*scale);}; // height on the head, mm
    struct Bit {V o,n;uint32_t i;};vector<Bit> under;                        // the underside of the head
    for(size_t i=face;i<g.v.size();i++){auto& v=g.v[i];if(int(v.p.w+.5f)==SKIN&&v.uv.z>.5f&&low(v.p.xyz)<-20)under.push_back(Bit{v.p.xyz,v.n.xyz,uint32_t(i)});}
    vector<Seam> seam;if(under.empty())return seam;
    auto nearest=[&](V p,float& away,bool& in){
        float best=1e9f;const Bit* hit=nullptr;
        for(auto& b:under){V d=p-b.o;float dd=dot(d,d);if(dd<best){best=dd;hit=&b;}}
        away=sqrtf(best);in=dot(p-hit->o,hit->n)<0;return hit->i;
    };
    vector<float> push(n);vector<V> out(n);
    for(size_t i=0;i<n;i++){
        const auto& v=g.v[throat+i];V p=v.p.xyz;
        if(part.part[i]||low(p)<-190)continue;
        float away;bool in;nearest(p,away,in);
        if(away>=R)continue;
        push[i]=in?R*std::max(0.f,1-away/(ADA_TUCK*R)):R-sqrtf(std::max(0.f,R*R-(R-away)*(R-away)));
        out[i]=unit(v.n.xyz-head.y*(dot(v.n.xyz,head.y)/(scale*scale)));
    }
    for(size_t i=0;i<n;i++)if(push[i]>0){
        V p=g.v[throat+i].p.xyz+out[i]*push[i];g.v[throat+i].p.xyz=p;
        float away;bool in;uint32_t from=nearest(p,away,in);
        seam.push_back({uint32_t(throat+i),from,in?1.f:ss(.55f*R,.06f*R,away)});
    }
    vector<V> m(n);
    for(size_t t=0;t<part.tri.size();t+=3){
        int i=part.tri[t],j=part.tri[t+1],k=part.tri[t+2];V o=g.v[throat+i].p.xyz,d=cross(g.v[throat+j].p.xyz-o,g.v[throat+k].p.xyz-o);
        m[i]+=d;m[j]+=d;m[k]+=d;
    }
    for(size_t i=0;i<n;i++)if(!part.part[i])g.v[throat+i].n.xyz=unit(m[i]);
    return seam;
}
inline void blend(Mesh& g,const vector<Seam>& seam){
    for(auto& s:seam){auto &v=g.v[s.at],&f=g.v[s.from];v.c.xyz=mix(v.c.xyz,f.c.xyz,s.w);v.n.xyz=unit(mix(v.n.xyz,f.n.xyz,s.w));}
}
// Where the jaw meets the throat each keeps the light from the other. skin() shades the throat; this shades the jaw and the skin
// behind it by how much of the throat it can see, so the two run into one another without a line. `throat` and `face` are the first
// vertices of the two meshes.
inline void underJaw(Mesh& g,const Bare& part,size_t throat,size_t face,const Frame& head){
    struct Bit {V o,n;float area;};
    vector<Bit> bits;const float scale=len(head.y),reach=70*scale;
    auto low=[&](V p){return dot(p-head.o,head.y)/(scale*scale);}; // height on the head, mm
    for(size_t t=0;t<part.tri.size();t+=3){
        const auto &a=g.v[throat+part.tri[t]],&b=g.v[throat+part.tri[t+1]],&c=g.v[throat+part.tri[t+2]];
        V o=(a.p.xyz+b.p.xyz+c.p.xyz)/3,x=cross(b.p.xyz-a.p.xyz,c.p.xyz-a.p.xyz);float twice=len(x);
        if(low(o)<-150||twice<1e-3f)continue;
        V n=x/twice;if(dot(n,a.n.xyz)<0)n=-n;
        bits.push_back({o,n,.5f*twice});
    }
    for(size_t i=face;i<g.v.size();i++){
        auto& v=g.v[i];if(int(v.p.w+.5f)!=SKIN||v.uv.z<.5f||low(v.p.xyz)>-20)continue;
        float seen=0;
        for(auto& b:bits){
            V d=b.o-v.p.xyz;float dd=dot(d,d);if(dd>reach*reach)continue;
            float r=sqrtf(dd)+1e-3f,mine=dot(v.n.xyz,d)/r,its=-dot(b.n,d)/r;
            if(mine>0&&its>0)seen+=b.area*mine*its/(pi*dd+b.area);
        }
        seen=std::min(1.f,seen*1.9f);
        v.c.xyz*=vec(1.f)-seen*V{.24f,.29f,.33f};
    }
}
// What a stage costume changes besides its cloth. The head is dressed by the show (numbers::Wear).
struct Attire {
    Dye dye;
    enum Shoes {OWN,OXFORD,COURT} shoes=OWN;
    V leather{.030f,.026f,.026f};   // or the satin of a court shoe
    bool gloved=false;V kid{};
};
// `p` is already fitted to the body (Body::fit).
inline void build(Mesh& g,Role who,const Pose& p,Dresser& d,const vector<vector<V>>& x,LipRows* lips=nullptr,const Attire* a=nullptr){
    const Body& body=d.look.body;
    Costume c(g,who,p);
    c.w=len(body.rest[UPPER_L]-body.rest[UPPER_R])/334.f*.93f;
    const Rig rig(body,p);
    d.draw(g,rig,x,a?a->dye:Dye{});
    const size_t throat=g.v.size();
    skin(g,body,rig,c);
    for(int i=0;i<2;i++){
        {
            Scope foot(g,p.bone[i?FOOT_R:FOOT_L]);Leather shoe{g,who,i?-1:1};
            if(!a||a->shoes==Attire::OWN)Footwear{g,who,i?-1:1}.build();
            else if(a->shoes==Attire::OXFORD)shoe.oxford(Paint(a->leather,MATTE,.24f));
            else shoe.court(Paint(a->leather,VELVET,.32f));
        }
        size_t from=g.v.size();
        Hand(g,p,c.face,c.w,i).build(nullptr);
        if(a&&a->gloved)for(size_t j=from;j<g.v.size();j++){auto& v=g.v[j];v.c=four(a->kid,1);v.p.w=VELVET;v.n.w=.5f;v.uv=Q{v.p.x+v.p.z,v.p.y,2,0};}
    }
    if(a)return;
    if(who==ADA){ // the schoolbag swings a little behind the straps, which are part of the cardigan
        Scope frame(g,p.bone[CHEST]),pack(g,Frame{V{p.lagX*.825f,-50+p.lagY*.73f,-142}}.turn(Z,p.lagX*.012f));
        Satchel(g).pack();
    }
    const size_t face=g.v.size();
    {
        Scope skull(g,c.head);
        Groom(c.face,g,p.fringe,p.knot).portrait(lips);
    }
    const auto seam=who==ADA?fillet(g,bare(body),throat,face,c.head):vector<Seam>{};
    underJaw(g,bare(body),throat,face,c.head);
    blend(g,seam);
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
    const Take* before; // the film that runs straight into this one: its last frame is this one's first, and the clothes go on hanging
    std::unique_ptr<Dresser> dresser;
    vector<int> since; // the first frame of the unbroken stretch each frame belongs to
    const Action& action(int f)const{return f<0?before->at(int(before->frames.size())-1+f):take.at(f);}
    Filmed(const Take& t,int j,const Take* b=nullptr):take(t),who(j),before(b){
        for(int i=0;i<int(t.frames.size());i++){
            auto& p=t.at(i).actor[j];
            bool on=i&&p.visible&&t.at(i-1).actor[j].visible&&len(p.bone[HIPS].o-t.at(i-1).actor[j].bone[HIPS].o)<140;
            since.push_back(on?since.back():i);
        }
        if(before&&take.at(0).actor[j].visible){
            auto flows=[&](int f){auto &p=action(f).actor[j],&q=action(f-1).actor[j];return q.visible&&len(p.bone[HIPS].o-q.bone[HIPS].o)<140;};
            int f=0;while(f-1>-int(before->frames.size())&&flows(f))f--;
            for(int& s:since){if(s)break;s=f;}
        }
    }
    void build(Mesh& g,int i,LipRows* lips){
        if(!dresser)dresser=std::make_unique<Dresser>(Look::everyday(Role(who)));
        auto& body=dresser->look.body;
        auto film=[&](int f){return body.fit(action(f).actor[who]);};
        auto& x=dresser->at(i,since[i],film,kitchen(take.at(i)));
        figure::build(g,Role(who),film(i),*dresser,x,lips);
    }
};
} // namespace jf::figure
