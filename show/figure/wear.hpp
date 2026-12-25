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
    vector<int> trimSheet,sheetTo,sheets;vector<float> sheetBy; // bands and pockets are firmer than the cloth under them: grids of points on it, evened out
    vector<uint32_t> within,back; // the vertices the inside needs
    int soft=0;vector<int> beside,besideAt; // rounds of smoothing before the cloth is drawn, and each point's neighbours
    Cutting(const Body& b,const string& n):cloth(b,n),paint(b.file.floats(n+"/paint").data()){
        auto& f=b.file;string k=n+"/";
        row=f.ints(k+"row");col=f.ints(k+"col");mixing=f.floats(k+"mix");fine=f.ints(k+"fine");vert=f.ints(k+"vert");
        tri=f.ints(k+"tri");inside=f.ints(k+"inside");rim=f.ints(k+"rim");rimAt=f.ints(k+"rimat");uv=f.floats(k+"uv");lift=f.floats(k+"lift");
        edge=f.floats(k+"paint")[5];if(uv[2]>1.5f)weave=uv[2];
        trim=f.ints(k+"trim");
        if(!trim.empty()){
            trimTo=f.ints(k+"trimto");trimInk=f.ints(k+"trimink");trimBy=f.floats(k+"trimby");trimOff=f.floats(k+"trimoff");trimUv=f.floats(k+"trimuv");
            trimWeight=f.floats(k+"trimweight");auto& q=f[k+"trimbone"];trimBone.assign(q.bytes.begin(),q.bytes.end());
            if(f.has(k+"sheets")){trimSheet=f.ints(k+"trimsheet");sheetTo=f.ints(k+"sheet");sheetBy=f.floats(k+"sheetby");sheets=f.ints(k+"sheets");}
            auto c=f.floats(k+"inks");for(size_t i=0;i<c.size();i+=5)inks.push_back(Ink(&c[i]));
        }
        if(f.has(k+"soft")){
            soft=int(f.floats(k+"soft")[0]);besideAt.assign(cloth.cut.size()+1,0);auto& e=cloth.edge;
            for(int i:e)besideAt[i+1]++;
            for(size_t i=1;i<besideAt.size();i++)besideAt[i]+=besideAt[i-1];
            auto at=besideAt;beside.resize(e.size());
            for(size_t i=0;i<e.size();i+=2){beside[at[e[i]]++]=e[i+1];beside[at[e[i+1]]++]=e[i];}
        }
        back.assign(vert.size(),~0u);
        for(int i:inside)if(back[i]==~0u){back[i]=uint32_t(within.size());within.push_back(i);}
    }
    // The third number of a place on the pattern is a weave, or, below zero, how worn the cloth is there: that goes in w.
    static Q worn(const float* u){return Q{u[0],u[1],std::max(0.f,u[2]),std::min(0.f,u[2])};}
    // A thick cloth rounds off whatever is smaller than itself. One pass in, one pass out: the folds keep their size.
    vector<V> rounded(vector<V> x)const{
        vector<V> y(x.size());
        for(int r=0;r<2*soft;r++){
            const float by=r%2?-.52f:.50f;
            for(size_t i=0;i<x.size();i++){V a{};int c=besideAt[i+1]-besideAt[i];for(int k=besideAt[i];k<besideAt[i+1];k++)a+=x[beside[k]];y[i]=c?mix(x[i],a/float(c),by):x[i];}
            x.swap(y);
        }
        return x;
    }
    struct Sheet {
        int rows=0,cols=0;bool closed=false;vector<V> p,n;
        V along(const vector<V>& a,int r,float c)const{int i=closed?int(c)%cols:std::min(int(c),cols-2);float t=closed?c-floorf(c):c-i;return mix(a[r*cols+i],a[r*cols+(i+1)%cols],t);}
        // `c` and `r` count columns and rows; a point may lie a little outside the first row, round the edge, and past the ends, carried straight on.
        V at(float c,float r,float h)const{
            if(closed){c=fmodf(c,float(cols));if(c<0)c+=cols;}
            float past=closed?0:c-std::clamp(c,0.f,float(cols-1));c-=past;
            int q=std::clamp(int(floorf(r)),0,rows-2);float f=r-q,over=std::max(0.f,-f);f=std::max(0.f,f);
            V a=along(p,q,c),o=mix(a,along(p,q+1,c),f);
            if(over>0)o-=(along(p,std::min(q+2,rows-1),c)-a)*(over*.5f);
            if(past!=0){float in=c-(past>0?1.f:-1.f)*std::min(5,cols-1);o+=(along(p,0,c)-along(p,0,in)+along(p,rows-1,c)-along(p,rows-1,in))*(.5f*fabsf(past)/std::min(5,cols-1));}
            return o+unit(mix(along(n,q,c),along(n,q+1,c),f))*h;
        }
    };
    // Where the cloth takes each sheet, with creases narrower than about 25 mm taken out: one pass in, one pass out, so it keeps its size.
    vector<Sheet> spread(const vector<V>& s,const vector<V>& m)const{
        vector<Sheet> out(sheets.size()/4);
        for(size_t k=0;k<out.size();k++){
            Sheet& a=out[k];const int first=sheets[4*k],R=a.rows=sheets[4*k+1],C=a.cols=sheets[4*k+2];a.closed=sheets[4*k+3];
            a.p.resize(R*C);a.n.resize(R*C);vector<V> up(R*C),t;
            for(int i=0;i<R*C;i++){const int* to=&sheetTo[3*(first+i)];const float* b=&sheetBy[3*(first+i)];a.p[i]=s[to[0]]*b[0]+s[to[1]]*b[1]+s[to[2]]*b[2];up[i]=m[to[0]]*b[0]+m[to[1]]*b[1]+m[to[2]]*b[2];}
            auto even=[&](vector<V>& x,float by){t=x;for(int r=0;r<R;r++)for(int c=0;c<C;c++){if(!a.closed&&(c==0||c==C-1))continue;x[r*C+c]=mix(t[r*C+c],(t[r*C+(c+1)%C]+t[r*C+(c+C-1)%C])*.5f,by);}};
            auto across=[&](vector<V>& x,float by){t=x;for(int r=1;r<R-1;r++)for(int c=0;c<C;c++)x[r*C+c]=mix(t[r*C+c],(t[(r+1)*C+c]+t[(r-1)*C+c])*.5f,by);};
            for(int i=0;i<12;i++){even(a.p,.5f);even(a.p,-.52f);if(i<4){across(a.p,.5f);across(a.p,-.52f);}}
            float way=0;
            for(int r=0;r<R;r++)for(int c=0;c<C;c++){
                int e=a.closed?(c+1)%C:std::min(c+1,C-1),w=a.closed?(c+C-1)%C:std::max(c-1,0);
                V d=cross(a.p[r*C+e]-a.p[r*C+w],a.p[std::min(r+1,R-1)*C+c]-a.p[std::max(r-1,0)*C+c]);a.n[r*C+c]=unit(d);way+=dot(a.n[r*C+c],up[r*C+c]);
            }
            if(way<0)for(V& d:a.n)d=-d;
            for(int i=0;i<3;i++)even(a.n,.5f);
        }
        return out;
    }
    void draw(Mesh& g,const Rig& rig,const vector<V>& hung,const Dye& dye)const{
        const vector<V> eased=soft?rounded(hung):vector<V>();const vector<V>& x=soft?eased:hung;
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
            g.v.push_back(Vertex(g.f.at(s[k]+m[k]*lift[i]),p,worn(&uv[3*i]),g.f.normal(m[k])));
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
        const vector<Sheet> laid=spread(s,m);
        for(size_t i=0;i<c;i++){
            const int* t=&trimTo[3*i];const float *b=&trimBy[3*i],*o=&trimOff[4*i];
            if(!laid.empty()&&trimSheet[i]>=0){q[i]=laid[trimSheet[i]].at(o[0],o[1],o[3]);continue;}
            V on=s[t[0]]*b[0]+s[t[1]]*b[1]+s[t[2]]*b[2];
            if(o[3]<-1.5e6f)q[i]=rig.blend(&trimBone[4*i],&trimWeight[4*i]).at(V{o[0],o[1],o[2]});
            else if(o[3]<-1e5f)q[i]=on+simd_mul(rig.blend(&trimBone[4*i],&trimWeight[4*i]).r,V{o[0],o[1],o[2]});
            else q[i]=on+unit(m[t[0]]*b[0]+m[t[1]]*b[1]+m[t[2]]*b[2])*o[3];
        }
        for(size_t t=0;t<trim.size();t+=3){
            V a=q[trim[t]],b=q[trim[t+1]],e=q[trim[t+2]],d=cross(b-a,e-a);
            for(int j=0;j<3;j++)face[trim[t+j]]+=d;
        }
        for(size_t i=0;i<c;i++)g.v.push_back(Vertex(g.f.at(q[i]),inked[trimInk[i]],worn(&trimUv[3*i]),g.f.normal(unit(face[i]))));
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
    // A jump starts from the pose the clothes were cut in: this many steps to walk into the new one, to fall freely until nothing is left lying where it does not belong
    // (at the pace of the film a front slides off a lap for seconds), and to hang there as they will in the film.
    inline static int walk=18,settle=30,rest=8;
    static constexpr float falling=.62f,slippery=.12f; // the speed cloth keeps, and the friction it has, while it settles
    static void draft(){lead=2;walk=7;settle=5;rest=2;} // rough folds, quickly: for checks of framing and words only
    inline static bool stiff=false;                     // the clothes go where the limbs carry them and don't hang at all: for checks of who is where
    explicit Dresser(Look& l):look(l),skin(l.body){
        for(auto& c:l.layers)cloth.emplace_back(c->cloth);
        if(auto* q=getenv("ROUNDS"))rounds=atoi(q);
    }
    using Film=std::function<Pose(int)>; // poses already fitted to the body (Body::fit)
    void step(const Rig& rig,const vector<Slab>& things,bool settling=false){
        skin.move(rig);skin.bare();
        for(auto& c:cloth)c.step(rig,skin,things,rounds,settling?falling:calm,settling?slippery:1);
    }
    // From the pose the clothes were cut in, set down where the performer stands and facing their way, to the pose they are in.
    // (Turned bone by bone from the way they were cut, a body that ends up facing the other way is wrung on the way there, and flings the clothes about.)
    static Rig standing(const Rig& to){Rig all;for(auto& b:all.bone)b=to.bone[B_FALL];return all;}
    static Rig between(const Body& b,const Rig& to,float s){
        const Turn& at=to.bone[B_FALL];const simd_float3x3 back=simd_transpose(at.r);
        static const int joint[]={CLAV_L,UPPER_L,UPPER_L,UPPER_L,UPPER_L,ELBOW_L,ELBOW_L,ELBOW_L,ELBOW_L,WRIST_L,THIGH_L,THIGH_L,THIGH_L,THIGH_L,KNEE_L,KNEE_L,KNEE_L,KNEE_L,FOOT_L};
        Rig out;
        for(int k=0;k<BONE_COUNT;k++){
            bool axis=k<B_LEFT||k==B_FALL;int side=axis?0:(k-B_LEFT)/B_SIDE,j=k==B_FALL?int(HIPS):axis?k:joint[(k-B_LEFT)%B_SIDE];
            if(side)j+=j>=THIGH_L?THIGH_R-THIGH_L:CLAV_R-CLAV_L;
            V o=b.bind[j].o,q=mix(o,simd_mul(back,to.bone[k].at(o)-at.t),s);
            out.bone[k].r=simd_mul(at.r,simd_matrix3x3(simd_slerp(simd_quaternion(matrix_identity_float3x3),simd_quaternion(simd_mul(back,to.bone[k].r)),s)));
            out.bone[k].t=at.at(q)-simd_mul(out.bone[k].r,o);
        }
        return out;
    }
    // `first` is the first frame of an unbroken stretch: nothing earlier has anything to do with it.
    const vector<vector<V>>& at(int frame,int first,const Film& pose,const vector<Slab>& things={}){
        for(auto& k:kept)if(k.frame==frame)return k.x;
        frame=std::max(frame,first);
        if(stiff){now=frame;for(auto& c:cloth)c.place(Rig(look.body,pose(now)));keep();return kept[((now%5)+5)%5].x;}
        if(now==INT_MIN||frame<=now||frame>now+3||now<first){
            now=std::max(first,frame-lead);
            Rig aim(look.body,pose(now));
            for(auto& c:cloth)c.place(standing(aim));
            skin.to.clear();skin.move(standing(aim));
            for(int i=1;i<=walk+settle+rest;i++)step(between(look.body,aim,smooth(sat(i/float(walk)))),i>walk?things:vector<Slab>{},i>walk&&i<=walk+settle);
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
