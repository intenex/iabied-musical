#pragma once
// Dressing a performer: a body, the garments cut for it, and the state of the cloth from one frame to the next.
#include "cloth.hpp"
#include <functional>
#include <mutex>
#include <sstream>

namespace jf::figure {
constexpr const char* people[]={"june","felix","okafor","ada"};
// One garment as it is drawn: a finer, smoother surface that rides on the cloth, the inside where an opening shows it, and rolled edges.
struct Whole { // an irregular mesh is one chart whose faces are listed (see Mesh::stitches)
    Mesh& g;uint32_t base;size_t first;
    explicit Whole(Mesh& m):g(m),base(uint32_t(m.v.size())),first(m.tri.size()){}
    ~Whole(){
        if(!g.charted||g.v.size()==base)return;
        g.charts.push_back({base,int(g.v.size()-base)-1,0});g.stitches.push_back({base,first,g.tri.size()-first});
    }
};
// A stage costume is cut once and dyed for each part: an ink may name one of these instead of a colour of its own.
struct Dye {V cloth{1,1,1},second{1,1,1},trim{1,1,1},trousers{1,1,1};};
struct Ink {
    Paint paint;int slot;
    Ink(const float* p):paint(V{p[0],p[1],p[2]},Kind(int(p[3])%100),p[4]),slot(int(p[3])/100){}
    Paint in(const Dye& d)const{Paint p=paint;if(slot)p.c*=slot==1?d.cloth:slot==2?d.second:slot==3?d.trim:d.trousers;return p;}
};
struct Cutting {
    Garment cloth;
    vector<int> row,col,fine,vert,tri,inside,rim,rimAt;
    vector<float> mixing,uv,lift;
    Ink paint;float edge=1.3f,weave=0;
    // Collars, pockets, buttons, stitches: points that ride on the cloth.
    vector<int> trim,trimTo,trimInk;vector<uint8_t> trimBone;vector<float> trimBy,trimOff,trimUv,trimWeight;vector<Ink> inks;
    vector<uint32_t> within,back; // the vertices the inside needs
    Cutting(const Body& b,const string& n):cloth(b,n),paint(b.file.floats(n+"/paint").data()){
        auto& f=b.file;string k=n+"/";
        row=f.ints(k+"row");col=f.ints(k+"col");mixing=f.floats(k+"mix");fine=f.ints(k+"fine");vert=f.ints(k+"vert");
        tri=f.ints(k+"tri");inside=f.ints(k+"inside");rim=f.ints(k+"rim");rimAt=f.ints(k+"rimat");uv=f.floats(k+"uv");lift=f.floats(k+"lift");
        edge=f.floats(k+"paint")[5];if(uv[2]>1.5f)weave=uv[2];
        trim=f.ints(k+"trim");
        if(!trim.empty()){
            trimTo=f.ints(k+"trimto");trimInk=f.ints(k+"trimink");trimBy=f.floats(k+"trimby");trimOff=f.floats(k+"trimoff");trimUv=f.floats(k+"trimuv");
            trimWeight=f.floats(k+"trimweight");auto& q=f[k+"trimbone"];trimBone.assign(q.bytes.begin(),q.bytes.end());
            auto c=f.floats(k+"inks");for(size_t i=0;i<c.size();i+=5)inks.push_back(Ink(&c[i]));
        }
        back.assign(vert.size(),~0u);
        for(int i:inside)if(back[i]==~0u){back[i]=uint32_t(within.size());within.push_back(i);}
    }
    void draw(Mesh& g,const Rig& rig,const vector<V>& x,const Dye& dye)const{
        const Paint p=paint.in(dye);vector<Paint> inked;for(auto& i:inks)inked.push_back(i.in(dye));
        Whole piece(g);size_t n=row.size()-1;
        vector<V> s(n),m(n,V{});
        for(size_t i=0;i<n;i++){V a{};for(int k=row[i];k<row[i+1];k++)a+=x[col[k]]*mixing[k];s[i]=a;}
        for(size_t t=0;t<fine.size();t+=3){
            V a=s[fine[t]],b=s[fine[t+1]],c=s[fine[t+2]],d=cross(b-a,c-a);
            m[fine[t]]+=d;m[fine[t+1]]+=d;m[fine[t+2]]+=d;
        }
        for(auto& a:m)a=unit(a);
        uint32_t base=uint32_t(g.v.size());
        for(size_t i=0;i<vert.size();i++){
            int k=vert[i];
            g.v.push_back(Vertex(g.f.at(s[k]+m[k]*lift[i]),p,Q{uv[3*i],uv[3*i+1],uv[3*i+2],0},g.f.normal(m[k])));
        }
        for(int t:tri)g.tri.push_back(base+t);
        // The wrong side of the cloth.
        uint32_t under=uint32_t(g.v.size());Paint lining=p.tint(.80f);
        for(uint32_t i:within){int k=vert[i];g.v.push_back(Vertex(g.f.at(s[k]-m[k]*edge),lining,Q{uv[3*i],uv[3*i+1],weave,0},-g.f.normal(m[k])));}
        for(size_t t=0;t<inside.size();t+=3){g.tri.push_back(under+back[inside[t]]);g.tri.push_back(under+back[inside[t+2]]);g.tri.push_back(under+back[inside[t+1]]);}
        // A turned edge.
        const int sides=7;
        for(size_t l=0;l+1<rimAt.size();l++){
            int a=rimAt[l],count=rimAt[l+1]-a;uint32_t from=uint32_t(g.v.size());float run=0;
            for(int i=0;i<=count;i++){
                int k=rim[a+i%count],before=rim[a+(i+count-1)%count],after=rim[a+(i+1)%count];
                V along=unit(s[after]-s[before]),up=m[k],out=unit(cross(along,up));
                if(i)run+=len(s[k]-s[before]);
                for(int j=0;j<=sides;j++){
                    float w=tau*j/sides;V r=out*cosf(w)+up*sinf(w);
                    g.v.push_back(Vertex(g.f.at(s[k]+r*edge*(1+.15f)),p,Q{run,w*edge,weave,0},g.f.normal(r)));
                    if(i&&j){uint32_t q=uint32_t(g.v.size())-1;g.quad(q-sides-2,q-sides-1,q,q-1);}
                }
            }
            (void)from;
        }
        size_t c=trimInk.size();if(!c)return;
        uint32_t at=uint32_t(g.v.size());vector<V> q(c),face(c,V{});
        for(size_t i=0;i<c;i++){
            const int* t=&trimTo[3*i];const float *b=&trimBy[3*i],*o=&trimOff[4*i];
            V on=s[t[0]]*b[0]+s[t[1]]*b[1]+s[t[2]]*b[2];
            if(o[3]<-1.5e6f)q[i]=rig.blend(&trimBone[4*i],&trimWeight[4*i]).at(V{o[0],o[1],o[2]});
            else if(o[3]<-1e5f)q[i]=on+simd_mul(rig.blend(&trimBone[4*i],&trimWeight[4*i]).r,V{o[0],o[1],o[2]});
            else q[i]=on+unit(m[t[0]]*b[0]+m[t[1]]*b[1]+m[t[2]]*b[2])*o[3];
        }
        for(size_t t=0;t<trim.size();t+=3){
            V a=q[trim[t]],b=q[trim[t+1]],e=q[trim[t+2]],d=cross(b-a,e-a);
            for(int j=0;j<3;j++)face[trim[t+j]]+=d;
        }
        for(size_t i=0;i<c;i++)g.v.push_back(Vertex(g.f.at(q[i]),inked[trimInk[i]],Q{trimUv[3*i],trimUv[3*i+1],trimUv[3*i+2],0},g.f.normal(unit(face[i]))));
        for(int t:trim)g.tri.push_back(at+t);
    }
};
// FIGURE=0 shows the performers as they were before they had bodies, for comparison.
inline bool on(){static const bool yes=[]{auto* e=getenv("FIGURE");return !e||*e!='0';}();return yes;}
// How far a full skirt stands out, by height and direction, so that hands can rest on it instead of in it.
struct Skirt {
    static constexpr int ROUND=36,HIGH=40;
    float low=0,step=1,r[HIGH][ROUND]={};bool any=false;
    void read(const vector<V>& x,V hips,float top){
        low=1e9f;for(V p:x)low=fminf(low,p.y-hips.y);
        step=(top-hips.y-low)/(HIGH-1);if(step<=1)return;any=true;
        for(V p:x){V q=p-hips;int y=int(roundf((q.y-low)/step));if(y<0||y>=HIGH)continue;
            int a=int(floorf(atan2f(q.x,q.z)/tau*ROUND+ROUND+.5f))%ROUND;r[y][a]=fmaxf(r[y][a],hypotf(q.x,q.z));}
        for(int round=0;round<ROUND;round++)for(int y=0;y<HIGH;y++)for(int a=0;a<ROUND;a++)if(r[y][a]==0)r[y][a]=fmaxf(fmaxf(r[y][(a+1)%ROUND],r[y][(a+ROUND-1)%ROUND]),y?r[y-1][a]*.98f:0);
    }
    // The distance from the middle of the hips to the cloth; `q` is measured from the hips, turned with them.
    float at(V q)const{
        float y=std::clamp((q.y-low)/step,0.f,HIGH-1.001f),a=atan2f(q.x,q.z)/tau*ROUND+ROUND;int i=int(y),j=int(floorf(a));y-=i;a-=j;
        auto g=[&](int m,int n){return r[m][n%ROUND];};
        return mix(mix(g(i,j),g(i,j+1),a),mix(g(i+1,j),g(i+1,j+1),a),y)*(1-ss(low+step*(HIGH-1),low+step*(HIGH+3),q.y));
    }
};
// JF_CAST=folder/ tries on clothes cut into another folder.
inline string cast(){auto* e=getenv("JF_CAST");return e?string(e):string("out/figure/cast/");}
struct Look {
    Body body;
    Skirt skirt;
    vector<std::unique_ptr<Cutting>> layers; // from the skin outwards
    Look(Role r,const string& path,vector<string> names={}):body(r,path){
        if(names.empty()){auto& b=body.file["layers"];std::stringstream all(string(b.bytes.begin(),b.bytes.end()));for(string n;std::getline(all,n,',');)names.push_back(n);}
        for(auto& n:names){
            layers.push_back(std::make_unique<Cutting>(body,n));
            if(n=="skirt"||n=="dress")skirt.read(body.file.points(n+"/x"),body.bind[HIPS].o,body.bind[SPINE].o.y+20);
        }
    }
    // A stage costume, "gown" or "tails": show/figure/costumes.py.
    static Look& costume(Role r,const string& cut){
        static std::map<string,std::unique_ptr<Look>> all;static std::mutex gate;std::lock_guard<std::mutex> hold(gate);
        string name=string(people[r])+"-"+cut;auto& l=all[name];
        if(!l)l=std::make_unique<Look>(r,cast()+name+".fig");
        return *l;
    }
    static Look& everyday(Role r){
        static std::unique_ptr<Look> all[4];static std::mutex gate;std::lock_guard<std::mutex> hold(gate);
        if(!all[r])all[r]=std::make_unique<Look>(r,cast()+people[r]+".fig",vector<string>{"jeans","tee","coat"});
        return *all[r];
    }
};
// The clothes on one performer through time. Ask for frames in any order: what is needed before them is hung first.
struct Dresser {
    Look& look;
    Obstacle skin;
    vector<Hang> cloth;
    int now=INT_MIN;
    struct Kept {int frame=INT_MIN;vector<vector<V>> x;} kept[5];
    int rounds=16;float calm=.10f;
    inline static int lead=26; // frames of the performance played in before a still; a whole film plays in everything (main.mm)
    inline static int walk=18,rest=16; // a jump starts from the pose it was cut in: this many steps to walk into the new one, and to hang there
    static void draft(){lead=2;walk=7;rest=3;} // rough folds, quickly: for checks of framing and words only
    explicit Dresser(Look& l):look(l),skin(l.body){
        for(auto& c:l.layers)cloth.emplace_back(c->cloth);
        if(auto* q=getenv("ROUNDS"))rounds=atoi(q);
    }
    using Film=std::function<Pose(int)>; // poses already fitted to the body (Body::fit)
    void step(const Rig& rig,const vector<Slab>& things){
        skin.move(rig);skin.bare();
        for(auto& c:cloth)c.step(rig,skin,things,rounds,calm);
    }
    static Rig between(const Body& b,const Rig& to,float s){
        static const int joint[]={CLAV_L,UPPER_L,UPPER_L,UPPER_L,UPPER_L,ELBOW_L,ELBOW_L,ELBOW_L,ELBOW_L,WRIST_L,THIGH_L,THIGH_L,THIGH_L,THIGH_L,KNEE_L,KNEE_L,KNEE_L,KNEE_L,FOOT_L};
        Rig out;
        for(int k=0;k<BONE_COUNT;k++){
            bool axis=k<B_LEFT||k==B_FALL;int side=axis?0:(k-B_LEFT)/B_SIDE,j=k==B_FALL?int(HIPS):axis?k:joint[(k-B_LEFT)%B_SIDE];
            if(side)j+=j>=THIGH_L?THIGH_R-THIGH_L:CLAV_R-CLAV_L;
            V o=b.bind[j].o,q=mix(o,to.bone[k].at(o),s);
            out.bone[k].r=simd_matrix3x3(simd_slerp(simd_quaternion(matrix_identity_float3x3),simd_quaternion(to.bone[k].r),s));
            out.bone[k].t=q-simd_mul(out.bone[k].r,o);
        }
        return out;
    }
    // `first` is the first frame of an unbroken stretch: nothing earlier has anything to do with it.
    const vector<vector<V>>& at(int frame,int first,const Film& pose,const vector<Slab>& things={}){
        for(auto& k:kept)if(k.frame==frame)return k.x;
        frame=std::max(frame,first);
        if(now==INT_MIN||frame<=now||frame>now+3||now<first){
            now=std::max(first,frame-lead);
            Rig aim(look.body,pose(now));
            for(auto& c:cloth)c.place(Rig());
            skin.to.clear();skin.move(Rig());
            for(int i=1;i<=walk+rest;i++)step(between(look.body,aim,smooth(sat(i/float(walk)))),i>walk?things:vector<Slab>{});
            keep();
        }
        while(now<frame){now++;step(Rig(look.body,pose(now)),things);keep();}
        for(auto& k:kept)if(k.frame==frame)return k.x;
        throw std::logic_error("lost a frame of cloth");
    }
    void keep(){
        Kept& k=kept[((now%5)+5)%5];k.frame=now;k.x.resize(cloth.size());
        for(size_t i=0;i<cloth.size();i++)k.x[i]=cloth[i].x;
    }
    void draw(Mesh& g,const Rig& rig,const vector<vector<V>>& x,const Dye& dye={}){for(size_t i=0;i<x.size();i++)look.layers[i]->draw(g,rig,x[i],dye);}
};
} // namespace jf::figure
