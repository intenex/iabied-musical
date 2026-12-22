#pragma once
// Cloth, hung rather than swung. Each frame the garment first goes wherever the body underneath it went, then settles under its own
// weight against the body, so folds form, deepen and let go but nothing flaps.
#include "rig.hpp"

namespace jf::figure {
// The body as an obstacle: the skin at the start and at the end of a frame, and a grid to find what is near.
struct Obstacle {
    const Body& body;
    vector<V> from,to,p,n;
    static constexpr float cell=34;
    static constexpr int slots=8192;
    vector<int> head,next;
    explicit Obstacle(const Body& b):body(b),head(slots,-1),next(b.skin.size()){}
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
    // Walk downhill from the last nearest vertex.
    int walk(int i,V q)const{
        float best=simd_distance_squared(p[i],q);
        for(int guard=0;guard<40;guard++){
            int to=i;
            for(int k=body.nearAt[i];k<body.nearAt[i+1];k++){float d=simd_distance_squared(p[body.near[k]],q);if(d<best){best=d;to=body.near[k];}}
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
    vector<float> length,most,stiff;
    vector<float> pin;                          // how firmly a point keeps to its place on the body: a collar, a waistband, a cuff
    vector<float> loose;                        // the most a point may stand off the skin, 0 for no limit
    float gap=3,bending=1,weightiness=1,grip=.5f;
    Garment(const Body& b,const string& n):body(b),name(n){
        auto& f=b.file;string k=n+"/";
        cut=f.points(k+"x");weight=f.floats(k+"weight");home=f.ints(k+"home");
        auto& q=f[k+"bone"];bone.assign(q.bytes.begin(),q.bytes.end());
        edge=f.ints(k+"edge");length=f.floats(k+"length");far=f.ints(k+"far");most=f.floats(k+"most");
        crease=f.ints(k+"crease");stiff=f.floats(k+"stiff");pin=f.floats(k+"pin");loose=f.floats(k+"loose");
        auto s=f.floats(k+"feel");gap=s[0];bending=s[1];weightiness=s[2];grip=s[3];
    }
};
struct Hang {
    const Garment& g;
    vector<V> x,was,drift;
    vector<int> own,near;
    vector<Turn> carried;
    explicit Hang(const Garment& c):g(c),x(c.cut),was(c.cut),drift(c.cut.size()),own(c.home),near(c.cut.size(),-1),carried(c.cut.size()){}
    void place(const Rig& rig){
        own=g.home;
        for(size_t i=0;i<x.size();i++){carried[i]=rig.blend(&g.bone[4*i],&g.weight[4*i]);x[i]=carried[i].at(g.cut[i]);drift[i]={};}
        was=x;
    }
    // One frame. The obstacle already knows where the body was and where it is now.
    void step(const Rig& rig,Obstacle& skin,const vector<Slab>& things,int rounds,float calm){
        size_t n=x.size();
        vector<V> go(n),pinned(n);
        for(size_t i=0;i<n;i++){
            Turn m=rig.blend(&g.bone[4*i],&g.weight[4*i]);
            // Where this point would be if it were painted on.
            simd_float3x3 back=simd_inverse(carried[i].r);
            V local=simd_mul(back,x[i]-carried[i].t);
            V d=m.at(local)-x[i];float l=len(d);
            go[i]=l>240?d*(240/l):d;
            carried[i]=m;pinned[i]=m.at(g.cut[i]);
        }
        const float dt=1.f/(30*rounds);
        const V fall{0,-9810*g.weightiness*dt*dt,0};
        const float keep=powf(calm,1.f/rounds);
        const float soft=1/(g.bending*dt*dt*2.4e5f);
        const int looks=std::max(1,rounds/5);
        for(int r=0;r<rounds;r++){
            if(r%looks==0){
                skin.sample((r+std::min(looks,rounds-r))/float(rounds));
                for(size_t i=0;i<n;i++){own[i]=skin.walk(own[i],x[i]+go[i]/float(rounds));near[i]=skin.other(x[i],skin.body.part[own[i]],30);}
            }
            for(size_t i=0;i<n;i++){
                x[i]+=go[i]/float(rounds);was[i]=x[i];
                x[i]+=drift[i]*keep+fall;
            }
            for(size_t e=0;e<g.far.size();e+=2){
                V &a=x[g.far[e]],&b=x[g.far[e+1]];V d=b-a;float l2=dot(d,d),m=g.most[e/2];
                if(l2<=m*m)continue;
                float l=sqrtf(l2);d*=.5f*(l-m)/l;a+=d;b-=d;
            }
            for(size_t e=0;e<g.crease.size();e+=4){
                const int* c=&g.crease[e];const float* k=&g.stiff[e];
                V s=x[c[0]]*k[0]+x[c[1]]*k[1]+x[c[2]]*k[2]+x[c[3]]*k[3];
                float w=k[0]*k[0]+k[1]*k[1]+k[2]*k[2]+k[3]*k[3];
                s/=-(w+soft);
                for(int j=0;j<4;j++)x[c[j]]+=s*k[j];
            }
            for(size_t e=0;e<g.edge.size();e+=2){
                V &a=x[g.edge[e]],&b=x[g.edge[e+1]];V d=b-a;float l=len(d),m=g.length[e/2];
                // Cloth gives a little when it is pushed together, almost nothing when it is pulled.
                float k=l>m?.5f:.34f;
                d*=k*(l-m)/std::max(l,1e-4f);a+=d;b-=d;
            }
            for(size_t i=0;i<n;i++){
                V m;
                if(near[i]>=0){float h=skin.height(near[i],x[i],m)-g.gap-3;if(h<0&&h>-26)x[i]-=m*(h*.7f);}
                float h=skin.height(own[i],x[i],m)-g.gap;
                float push=0;
                if(h<0){push=-h;x[i]+=m*push;}
                else if(g.loose[i]>0&&h>g.loose[i]){x[i]-=m*(h-g.loose[i]);}
                if(g.pin[i]>0)x[i]+=(pinned[i]-x[i])*(g.pin[i]*(r==0?1.f:.5f));
                if(push>0||h<.6f){ // friction
                    V slip=x[i]-was[i];slip-=m*dot(m,slip);
                    float s=len(slip),hold=g.grip*(push+.12f);
                    x[i]-=slip*(s>hold?hold/s:1.f);
                }
            }
            for(auto& b:things)for(size_t i=0;i<n;i++){
                V q=b.at.local(x[i]),e=simd_abs(q)-b.half-vec(g.gap);
                if(e.x>=0||e.y>=0||e.z>=0)continue;
                // Out through the nearest face.
                if(e.y>=e.x&&e.y>=e.z)q.y-=copysignf(e.y,q.y);else if(e.x>=e.z)q.x-=copysignf(e.x,q.x);else q.z-=copysignf(e.z,q.z);
                x[i]=b.at.at(q);
            }
            for(size_t i=0;i<n;i++){
                V d=x[i]-was[i];float l=len(d);
                drift[i]=l>6?d*(6/l):d;
            }
        }
    }
};
} // namespace jf::figure
