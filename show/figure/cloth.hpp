#pragma once
// Cloth, hung rather than swung. Each frame the garment first goes wherever the body underneath it went, then settles under its own
// weight against the body, so folds form, deepen and let go but nothing flaps.
#include "rig.hpp"

namespace jf::figure {
// The body as an obstacle: the skin at the start and at the end of a frame, and a grid to find what is near.
struct Obstacle {
    const Body& body;
    vector<V> from,to,p,n;
    vector<float> cover; // how high the clothes already on stand above each point of the skin
    static constexpr float cell=34;
    static constexpr int slots=8192;
    vector<int> head,next;
    vector<float> shoe; // a shoe is thicker than the foot in it
    float size=1; // this body against an adult's
    explicit Obstacle(const Body& b):body(b),head(slots,-1),next(b.skin.size()),shoe(b.skin.size(),0){
        const float k=size=(b.bind[UPPER_L].o.y-b.bind[HIPS].o.y)/348;
        for(size_t i=0;i<shoe.size();i++)for(int j=0;j<4;j++){int n=b.bone[4*i+j];if(n==B_LEFT+18||n==int(B_LEFT)+int(B_SIDE)+18)shoe[i]+=b.weight[4*i+j]*15*k;}
    }
    static int slot(int x,int y,int z){return int((uint32_t(x)*73856093u^uint32_t(y)*19349663u^uint32_t(z)*83492791u)%slots);}
    static simd_int3 where(V q){return simd_make_int3(int(floorf(q.x/cell)),int(floorf(q.y/cell)),int(floorf(q.z/cell)));}
    void move(const Rig& rig){
        size_t c=body.skin.size();
        from=to;to.resize(c);
        for(size_t i=0;i<c;i++)to[i]=rig.at(body.skin[i],&body.bone[4*i],&body.weight[4*i]);
        if(from.empty())from=to;
    }
    void sample(float t){
        size_t c=to.size();p.resize(c);n.assign(c,V{});
        for(size_t i=0;i<c;i++)p[i]=mix(from[i],to[i],t);
        for(size_t k=0;k<body.tri.size();k+=3){
            int a=body.tri[k],b=body.tri[k+1],d=body.tri[k+2];
            V m=cross(p[b]-p[a],p[d]-p[a]);n[a]+=m;n[b]+=m;n[d]+=m;
        }
        for(auto& m:n)m=unit(m);
        std::fill(head.begin(),head.end(),-1);
        for(size_t i=0;i<c;i++){auto w=where(p[i]);int s=slot(w.x,w.y,w.z);next[i]=head[s];head[s]=int(i);}
    }
    void bare(){cover=shoe;}
    void lay(const vector<V>& x,const vector<int>& own,float thick){
        vector<float> top(cover.size(),0);V m;
        for(size_t i=0;i<x.size();i++){
            float h=std::min(40*size,height(own[i],x[i],m)+thick);int o=own[i];top[o]=std::max(top[o],h);
            for(int k=body.nearAt[o];k<body.nearAt[o+1];k++)top[body.near[k]]=std::max(top[body.near[k]],h);
        }
        for(int r=0;r<3;r++){
            auto was=top;
            for(size_t i=0;i<top.size();i++){
                float sum=was[i],most=was[i];int c=1;
                for(int k=body.nearAt[i];k<body.nearAt[i+1];k++){float a=was[body.near[k]];sum+=a;most=std::max(most,a);c++;}
                top[i]=r==0?most:std::max(was[i]*.7f,sum/c);
            }
        }
        for(size_t i=0;i<top.size();i++)cover[i]=std::max(cover[i],top[i]);
    }
    // Walk downhill from the last nearest vertex.
    int walk(int i,V q,bool trunk=false)const{ // `trunk`: never stray onto an arm
        float best=simd_distance_squared(p[i],q);
        for(int guard=0;guard<40;guard++){
            int to=i;
            for(int k=body.nearAt[i];k<body.nearAt[i+1];k++){int j=body.near[k];if(trunk&&(body.part[j]==1||body.part[j]==2))continue;float d=simd_distance_squared(p[j],q);if(d<best){best=d;to=j;}}
            if(to==i)break;i=to;
        }
        return i;
    }
    // The nearest skin of some other limb.
    int other(V q,int part,float reach)const{
        auto c=where(q);int best=-1;float least=reach*reach;
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++)
            for(int i=head[slot(c.x+x,c.y+y,c.z+z)];i>=0;i=next[i]){
                if(body.part[i]==part)continue;
                float d=simd_distance_squared(p[i],q);if(d<least){least=d;best=i;}
            }
        return best;
    }
    // The nearest point of the skin about vertex i, with a smooth normal: returns the height above it.
    float height(int i,V q,V& normal)const{
        float best=1e9f,h=0;
        for(int k=body.ringAt[i];k<body.ringAt[i+1];k++){
            const int* t=&body.tri[3*body.ring[k]];
            V a=p[t[0]],ab=p[t[1]]-a,ac=p[t[2]]-a,ap=q-a;
            float d1=dot(ab,ap),d2=dot(ac,ap),aa=dot(ab,ab),bb=dot(ac,ac),m=dot(ab,ac),det=std::max(1e-6f,aa*bb-m*m);
            float v=(bb*d1-m*d2)/det,w=(aa*d2-m*d1)/det;
            v=std::max(0.f,v);w=std::max(0.f,w);float s=v+w;if(s>1){v/=s;w/=s;}
            V c=a+ab*v+ac*w,e=q-c;float d=dot(e,e);
            if(d<best){best=d;normal=unit(n[t[0]]*(1-v-w)+n[t[1]]*v+n[t[2]]*w);h=dot(e,normal);}
        }
        return h;
    }
};
// Furniture and anything else a garment may not pass through.
struct Slab {Frame at;V half;float round=6;};

struct Garment {
    const Body& body;
    string name;
    vector<V> cut;                              // the garment in the cutting pose
    vector<uint8_t> bone;vector<float> weight;
    vector<int> home;                           // the skin each point was cut over
    vector<int> edge,far,crease;                // pairs, pairs that only hold, and pairs of triangles
    vector<float> length,most,least,stiff;
    vector<float> bent;                         // how far each pair of triangles was cut from lying flat: folds the cloth goes back to. Empty: none
    vector<float> pin;                          // how firmly a point keeps to its place on the body: a collar, a waistband, a cuff
    vector<float> loose;                        // the most a point may stand off the skin, 0 for no limit
    vector<float> gap;                          // how far each point keeps off the skin
    vector<uint8_t> trunk;                      // 1 where the cloth covers the trunk: an arm may press it in, but never carry it off on its far side
    float bending=1,weightiness=1,grip=.5f,thick=0,size=1; // `thick`: how near two layers of one garment may come, 0 for no check
    Garment(const Body& b,const string& n):body(b),name(n){
        auto& f=b.file;string k=n+"/";
        cut=f.points(k+"x");weight=f.floats(k+"weight");home=f.ints(k+"home");
        auto& q=f[k+"bone"];bone.assign(q.bytes.begin(),q.bytes.end());
        edge=f.ints(k+"edge");length=f.floats(k+"length");far=f.ints(k+"far");most=f.floats(k+"most");least=f.floats(k+"least");
        crease=f.ints(k+"crease");stiff=f.floats(k+"stiff");pin=f.floats(k+"pin");if(f.has(k+"bent"))bent=f.floats(k+"bent");loose=f.floats(k+"loose");
        auto s=f.floats(k+"feel");gap=f.floats(k+"gap");bending=s[1];weightiness=s[2];grip=s[3];if(s.size()>5)size=s[5];if(s.size()>4&&s[4]>.45f)thick=(4+6*s[4])*size; // `size`: this body against an adult's
        trunk.assign(cut.size(),0);
        for(size_t i=0;i<cut.size();i++){
            float arm=0,fall=0;for(int j=0;j<4;j++){if(bone[4*i+j]==B_FALL){fall+=weight[4*i+j];continue;}int q=bone[4*i+j]-int(B_LEFT);if(q>=0&&q%int(B_SIDE)>=1&&q%int(B_SIDE)<=9)arm+=weight[4*i+j];}
            trunk[i]=fall>.02f||(b.part[home[i]]==0&&arm<.35f);
        }
    }
};
struct Hang {
    static constexpr float edging=10;  // how round the edges of the furniture are
    static constexpr float tug=.6f;   // the most cloth is drawn towards its place in one round when it is being smoothed out
    const Garment& g;
    vector<V> x,was,drift,last; // `last`: how each point moved of its own accord in the frame before
    vector<int> own,near;
    vector<Turn> carried;
    vector<int> met,bucket,chain; // points of the garment lying on another part of it
    vector<uint8_t> sat;         // held under the body, or between two limbs
    vector<float> snag,mend;     // how long the cloth at a point has been caught, and how firmly it is being smoothed out again
    explicit Hang(const Garment& c):g(c),x(c.cut),was(c.cut),drift(c.cut.size()),last(c.cut.size(),V{}),own(c.home),near(c.cut.size(),-1),carried(c.cut.size()),snag(c.cut.size(),0),mend(c.cut.size(),0){}
    void meet(){
        met.clear();if(g.thick<=0)return;
        const float cell=g.thick*1.7f,near2=sq(cell),apart2=sq(g.thick*3.2f);const int slots=16384;
        bucket.assign(slots,-1);chain.resize(x.size());
        auto at=[&](V q){return simd_make_int3(int(floorf(q.x/cell)),int(floorf(q.y/cell)),int(floorf(q.z/cell)));};
        auto slot=[&](int a,int b,int c){return int((uint32_t(a)*73856093u^uint32_t(b)*19349663u^uint32_t(c)*83492791u)%uint32_t(slots));};
        for(size_t i=0;i<x.size();i++){
            auto w=at(x[i]);
            for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++)
                for(int j=bucket[slot(w.x+a,w.y+b,w.z+c)];j>=0;j=chain[j])
                    if(g.trunk[i]==g.trunk[j]&&simd_distance_squared(x[i],x[j])<near2&&simd_distance_squared(g.cut[i],g.cut[j])>apart2){met.push_back(int(i));met.push_back(j);}
            int k=slot(w.x,w.y,w.z);chain[i]=bucket[k];bucket[k]=int(i);
        }
    }
    void place(const Rig& rig){
        own=g.home;
        for(size_t i=0;i<x.size();i++){carried[i]=rig.blend(&g.bone[4*i],&g.weight[4*i]);x[i]=carried[i].at(g.cut[i]);drift[i]=last[i]={};snag[i]=mend[i]=0;}
        was=x;
    }
    // A sleeve caught in the crook of an arm, or turned over on itself, stays badly stretched. Anyone would tug it straight:
    // after a few frames the cloth round the snag is drawn back to how it was cut, and then let go.
    void smoothOut(){
        const size_t n=x.size();vector<uint8_t> tight(n,0);vector<int> caught;
        for(size_t e=0;e<g.edge.size();e+=2){int a=g.edge[e],b=g.edge[e+1];float l=len(x[a]-x[b]),m=g.length[e/2];if(l>2.1f*m&&l-m>5*g.size&&!(sat[a]||sat[b]))tight[a]=tight[b]=1;}
        for(size_t i=0;i<n;i++){snag[i]=std::clamp(snag[i]+(tight[i]?1.f:-2.f),0.f,14.f);if(snag[i]>5)caught.push_back(int(i));}
        const float reach=1/sq(58*g.size);
        for(size_t i=0;i<n;i++){
            float want=0;for(int c:caught){float d=simd_distance_squared(g.cut[i],g.cut[c])*reach;if(d<3)want=std::max(want,expf(-d));}
            want*=.16f;mend[i]+=std::clamp(want-mend[i],-.010f,.020f);if(mend[i]>.04f)own[i]=g.home[i];
        }
    }
    // One frame. The obstacle already knows where the body was and where it is now.
    // `calm` is how much of its speed cloth keeps from one frame to the next, `rough` how much of its friction it has (less while it settles before a film starts).
    void step(const Rig& rig,Obstacle& skin,const vector<Slab>& things,int rounds,float calm,float rough=1){
        size_t n=x.size();
        vector<V> go(n),pinned(n),ride(n);vector<float> gap(g.gap);vector<uint8_t> still(n,0);vector<V> stop(n); // `stop`: the way out of what a point touches; cloth does not bounce
        for(size_t i=0;i<n;i++){
            Turn m=rig.blend(&g.bone[4*i],&g.weight[4*i]);
            // Where this point would be if it were painted on.
            simd_float3x3 back=simd_inverse(carried[i].r);
            V local=simd_mul(back,x[i]-carried[i].t);
            V d=m.at(local)-x[i];float l=len(d);
            go[i]=l>240?d*(240/l):d;ride[i]=x[i]+go[i];
            carried[i]=m;pinned[i]=m.at(g.cut[i]);
        }
        // Cloth can fall into the crease of a bent joint, whose walls then keep it there: once it has been caught for a while, only the skin it was cut over can stop it, until it is out.
        vector<uint8_t> free(n);for(size_t i=0;i<n;i++)free[i]=snag[i]>7;
        const float dt=1.f/(30*rounds);
        const V fall{0,-9810*g.weightiness*dt*dt,0};
        const float keep=powf(calm,1.f/rounds);
        static const float supple=getenv("BEND")?float(atof(getenv("BEND"))):.1f;
        const float soft=1/(g.bending*supple*dt*dt*2.4e5f);
        const int looks=std::max(1,rounds/5);
        for(int r=0;r<rounds;r++){
            if(r%looks==0){
                skin.sample((r+std::min(looks,rounds-r))/float(rounds));
                for(size_t i=0;i<n;i++){own[i]=free[i]?g.home[i]:skin.walk(own[i],x[i]+go[i]/float(rounds),g.trunk[i]);near[i]=skin.other(x[i],skin.body.part[own[i]],30*g.size);gap[i]=std::max(g.gap[i],skin.cover[own[i]]);}
            }
            if(r%looks==0)meet();
            for(size_t i=0;i<n;i++){
                x[i]+=go[i]/float(rounds);was[i]=x[i];
                x[i]+=drift[i]*keep+fall;
            }
            for(size_t e=0;e<g.far.size();e+=2){
                V &a=x[g.far[e]],&b=x[g.far[e+1]];V d=b-a;float l2=dot(d,d),m=g.most[e/2];
                float s=g.least[e/2];
                if(l2<s*s){float l=std::max(1.f,sqrtf(l2));d*=.16f*(l-s)/l;a+=d;b-=d;continue;}
                if(l2<=m*m)continue;
                float l=sqrtf(l2);d*=.5f*(l-m)/l;a+=d;b-=d;
            }
            for(size_t e=0;e<g.crease.size();e+=4){
                const int* c=&g.crease[e];const float* k=&g.stiff[e];
                V s=x[c[0]]*k[0]+x[c[1]]*k[1]+x[c[2]]*k[2]+x[c[3]]*k[3];
                float w=k[0]*k[0]+k[1]*k[1]+k[2]*k[2]+k[3]*k[3];
                if(!g.bent.empty()&&g.bent[e/4]>0){float l=len(s);s*=1-g.bent[e/4]/std::max(l,g.bent[e/4]*.5f);}
                s/=-(w+soft);
                for(int j=0;j<4;j++)x[c[j]]+=s*k[j];
            }
            for(size_t e=0;e<g.edge.size();e+=2){
                V &a=x[g.edge[e]],&b=x[g.edge[e+1]];V d=b-a;float l=len(d),m=g.length[e/2];
                // Cloth gives a little when it is pushed together, almost nothing when it is pulled.
                float k=l>m?.5f:.34f;
                d*=k*(l-m)/std::max(l,1e-4f);a+=d;b-=d;
            }
            for(size_t e=0;e<met.size();e+=2){
                V &a=x[met[e]],&b=x[met[e+1]];V d=b-a;float l2=dot(d,d);
                if(l2<g.thick*g.thick){float l=std::max(.5f,sqrtf(l2));d*=.4f*(l-g.thick)/l;a+=d;b-=d;}
            }
            for(size_t i=0;i<n;i++){
                V m,o;
                float h=skin.height(own[i],x[i],m)-gap[i];
                if(!free[i]&&h+gap[i]<-20*g.size){own[i]=g.home[i];x[i]=was[i]=pinned[i];h=skin.height(own[i],x[i],m)-gap[i];} // lost inside a limb: put it back
                stop[i]={};bool on=h<1.2f,held=false; // cloth between two limbs that face each other stays where it is squeezed
                if(near[i]>=0){float a=skin.height(near[i],x[i],o)-g.gap[i]-3*g.size;bool far=g.trunk[i]&&skin.body.part[near[i]]!=0&&skin.body.part[near[i]]<3&&dot(m,o)>.1f;if(!far&&a<0&&a>-26*g.size){if(dot(m,o)<-.1f&&(on||h+a<4*g.size))held=true;else{x[i]-=o*(a*.7f);h=skin.height(own[i],x[i],m)-gap[i];}}}
                for(auto& b:things){
                    V q=b.at.local(x[i]),a=simd_abs(q)-b.half,e=a-vec(g.gap[i]);
                    if(e.x>=0||e.y>=0||e.z>=0)continue;
                    // The edges are rounded, or cloth lying over one is pushed out to both sides of it and torn.
                    const float round=std::min(edging*g.size,.7f*simd_reduce_min(b.half)),off=round+g.gap[i];
                    V over=simd_max(a+vec(round),V{});float d=len(over);
                    if(d>=off)continue;
                    V z=b.at.local(skin.p[own[i]]),y=simd_abs(z)-b.half;
                    if(on||simd_reduce_max(y)<g.gap[i]+14*g.size){held=true;continue;} // sat on
                    if(d>.5f)q+=simd_make_float3(copysignf(over.x,q.x),copysignf(over.y,q.y),copysignf(over.z,q.z))*(std::min(off-d,9.f)/d);
                    else{ // deep inside: back out the way it came in, or else to the side the body is on
                        V w=simd_abs(b.at.local(was[i]))-b.half-vec(g.gap[i]);
                        int k=w.y>=-3?1:w.x>=-3?0:w.z>=-3?2:-1;
                        if(k>=0)q[k]-=copysignf(std::max(e[k],-9.f),q[k]);
                        else{k=y.y>=y.x&&y.y>=y.z?1:y.x>=y.z?0:2;float out=copysignf(b.half[k]+g.gap[i],z[k]);q[k]+=std::clamp(out-q[k],-9.f,9.f);}
                    }
                    V in=x[i];x[i]=b.at.at(q);stop[i]=unit(x[i]-in,V{});h=skin.height(own[i],x[i],m)-gap[i];
                }
                float push=0;
                if(h<0){push=free[i]?std::min(-h,2*tug*g.size):-h;x[i]+=m*push;stop[i]=m;}
                else if(g.loose[i]>0&&h>g.loose[i]){x[i]-=m*(h-g.loose[i]);}
                if(float hold=std::max(g.pin[i],mend[i]);hold>0){
                    V pull=(pinned[i]-x[i])*(hold*(r==0?1.f:.5f));
                    if(mend[i]>g.pin[i]){float l=len(pull),most=std::max(tug*g.size,l*g.pin[i]/hold);if(l>most)pull*=most/l;}
                    x[i]+=pull;
                }
                if(push>0||h<.6f||held){ // friction
                    V slip=x[i]-was[i];slip-=m*dot(m,slip);
                    float s=len(slip),hold=held?1e9f:rough*g.grip*(push+.12f);
                    x[i]-=slip*(s>hold?hold/s:1.f);
                }
                still[i]=held;
            }
            for(size_t i=0;i<n;i++){
                V d=x[i]-was[i];d-=stop[i]*std::max(0.f,dot(d,stop[i]));float l=len(d);
                drift[i]=still[i]?V{}:l>6?d*(6/l):d;
            }
        }
        sat=still;smoothOut();
        // Cloth that turns back on itself from one frame to the next is shaking, not moving.
        for(size_t i=0;i<n;i++){
            V d=x[i]-ride[i];float a=dot(d,last[i]),b=dot(last[i],last[i]);
            if(a<0&&b>.01f){V turn=last[i]*(a/b);d-=turn*.72f;x[i]=ride[i]+d;}
            last[i]=d;
        }
        skin.lay(x,own,2.2f);
    }
};
} // namespace jf::figure
