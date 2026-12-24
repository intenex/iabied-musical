#pragma once
// The body under the clothes: an anatomical skin fitted to each performer (body.py), and a rig that reads a Pose and shares
// the turn of every shoulder, wrist, hip and ankle along the limb instead of wringing it at one joint.
#include "../june-felix/performance.hpp"
#include <map>
#include <memory>

namespace jf::figure {
// ------------------------------------------------------------ the file the tailor writes
struct Block {
    vector<int> shape;char type='f';vector<char> bytes;
    size_t rows()const{return shape.empty()?0:shape[0];}
    int columns()const{return shape.size()>1?shape[1]:1;}
    template<class T> const T* as()const{return reinterpret_cast<const T*>(bytes.data());}
};
struct Pattern {
    std::map<string,Block> blocks;
    explicit Pattern(const string& path){
        std::ifstream in(path,std::ios::binary);
        char magic[4];int n=0;
        if(!in.read(magic,4)||memcmp(magic,"JFIG",4)||!in.read(reinterpret_cast<char*>(&n),4))
            throw std::runtime_error("Missing "+path+". Run show/figure/cut.sh.");
        for(int i=0;i<n;i++){
            int size[4];in.read(reinterpret_cast<char*>(size),16); // name length, type, dimensions, bytes
            string name(size[0],' ');in.read(name.data(),size[0]);
            Block b;b.type=char(size[1]);b.shape.resize(size[2]);
            in.read(reinterpret_cast<char*>(b.shape.data()),4*size[2]);
            b.bytes.resize(size[3]);in.read(b.bytes.data(),size[3]);
            if(!in)throw std::runtime_error("Cut short: "+path);
            blocks.emplace(name,std::move(b));
        }
    }
    bool has(const string& n)const{return blocks.count(n)>0;}
    const Block& operator[](const string& n)const{
        auto i=blocks.find(n);if(i==blocks.end())throw std::runtime_error("The tailor left out "+n);return i->second;
    }
    vector<V> points(const string& n)const{
        auto& b=(*this)[n];vector<V> out(b.rows());auto p=b.as<float>();
        for(size_t i=0;i<out.size();i++)out[i]={p[3*i],p[3*i+1],p[3*i+2]};
        return out;
    }
    vector<float> floats(const string& n)const{auto& b=(*this)[n];auto p=b.as<float>();return {p,p+b.bytes.size()/4};}
    vector<int> ints(const string& n)const{auto& b=(*this)[n];auto p=b.as<int>();return {p,p+b.bytes.size()/4};}
};

// ------------------------------------------------------------ bones
// A limb has four slices per bone: 0 follows the swing alone, 3 carries three quarters of the twist.
enum Bone {B_HIPS,B_SPINE,B_CHEST,B_NECK,B_HEAD,B_LEFT}; // then for each side:
enum Limb {B_CLAV,B_ARM,B_FORE=5,B_HAND=9,B_LEG,B_SHIN=14,B_FOOT=18,B_SIDE};
constexpr int B_FALL=B_LEFT+2*B_SIDE; // hangs straight down from the hips and only turns with them: what a skirt is cut on
constexpr int BONE_COUNT=B_FALL+1;
struct Turn { // a rigid movement from the cutting pose to the performance
    simd_float3x3 r=matrix_identity_float3x3;V t{};
    V at(V p)const{return simd_mul(r,p)+t;}
};
inline simd_float3x3 basis(V a,V b){ // a kept exactly, b as near as it can be
    a=unit(a);b=unit(b-a*dot(a,b),fabsf(a.x)<.8f?X:Z);return simd_matrix(a,b,cross(a,b));
}
inline simd_float3x3 axes(const Frame& f){return simd_matrix(unit(f.x),unit(f.y),unit(f.z));}
inline simd_float3x3 spin(V axis,float a){return simd_matrix3x3(simd_quaternion(a,axis));}
inline simd_float3x3 swing(V a,V b){return simd_matrix3x3(simd_quaternion(unit(a),unit(b)));}
inline float around(V axis,V a,V b){ // the angle that takes a to b about an axis
    a=a-axis*dot(axis,a);b=b-axis*dot(axis,b);return atan2f(dot(cross(a,b),axis),dot(a,b));
}
constexpr float HANG_BEND=17;               // degrees at the elbow of an arm at rest
constexpr float HANG_BESIDE[]={212,196};    // mm from the middle of the hips to a hanging wrist: him, and her
constexpr float HANG_PALM=24;               // degrees the back of a hanging hand turns to the front
constexpr float ADA_LOW=21;                 // mm Ada's head comes down on her neck
struct Body {
    Role who;
    Frame bind[JOINTS];      // the cutting pose
    V rest[JOINTS];          // the performance skeleton's own joints, standing
    vector<V> skin;vector<int> tri;
    vector<uint8_t> bone;vector<float> weight; // four each
    vector<int> ring,ringAt; // triangles about each vertex
    vector<int> near,nearAt; // and its neighbours
    vector<int> part;        // which limb: 0 trunk, 1 2 arms, 3 4 legs
    float upper[2],fore[2];
    V hinge[4];              // elbows and knees, left and right, in the cutting pose
    Pattern file;
    explicit Body(Role r,const string& path):who(r),file(path){
        auto j=file.points("body/joints"),a=file.points("body/axes"),q=file.points("body/rest");
        for(int i=0;i<JOINTS;i++){bind[i]={j[i],a[3*i],a[3*i+1],a[3*i+2]};rest[i]=q[i];}
        skin=file.points("body/skin");tri=file.ints("body/tri");weight=file.floats("body/weight");
        auto& b=file["body/bone"];bone.assign(b.bytes.begin(),b.bytes.end());
        int n=int(skin.size());
        vector<vector<int>> faces(n),next(n);
        for(size_t t=0;t<tri.size();t+=3)for(int k=0;k<3;k++){
            faces[tri[t+k]].push_back(int(t/3));
            for(int o=1;o<3;o++){int w=tri[t+(k+o)%3];auto& l=next[tri[t+k]];if(std::find(l.begin(),l.end(),w)==l.end())l.push_back(w);}
        }
        for(int i=0;i<n;i++){
            ringAt.push_back(int(ring.size()));ring.insert(ring.end(),faces[i].begin(),faces[i].end());
            nearAt.push_back(int(near.size()));near.insert(near.end(),next[i].begin(),next[i].end());
            int k=bone[4*i],s=k<B_LEFT?0:(k-B_LEFT)%B_SIDE,side=k<B_LEFT?0:(k-B_LEFT)/B_SIDE;
            part.push_back(k<B_LEFT||s==B_CLAV?0:s<B_LEG?1+side:3+side);
        }
        ringAt.push_back(int(ring.size()));nearAt.push_back(int(near.size()));
        for(int i=0;i<2;i++){
            int u=i?UPPER_R:UPPER_L,h=i?THIGH_R:THIGH_L;
            upper[i]=len(bind[u+1].o-bind[u].o);fore[i]=len(bind[u+2].o-bind[u+1].o);
            hinge[i]=unit(cross(bind[u+1].o-bind[u].o,bind[u+2].o-bind[u+1].o));
            hinge[2+i]=unit(bind[h+2].x);
        }
    }
    // Put the performance on this body: the shoulders come in to their own width and the arms take their own length. Hands and feet
    // stay exactly where the performance put them; the elbow keeps to its side of the line from shoulder to wrist.
    Pose fit(Pose p)const{
        const Frame chest=p.bone[CHEST];
        if(who==ADA)p.bone[HEAD].o-=p.bone[NECK].y*ADA_LOW; // a child's head sits low on a short neck
        for(int i=0;i<2;i++){
            int c=i?CLAV_R:CLAV_L;
            Frame &clav=p.bone[c],&up=p.bone[c+1],&elbow=p.bone[c+2],&wrist=p.bone[c+3];
            V old=up.o,line=unit(wrist.o-old),was=elbow.o-old;was-=line*dot(line,was);
            clav.o+=chest.dir(bind[c].o-rest[c]);up.o+=chest.dir(bind[c+1].o-rest[c+1]);
            const float hang=p.hang[i];
            V out,front;
            if(hang>0){
                // An arm that only hangs is as long as it is: these arms are longer than the performance's own, and with the hands
                // held where a shorter arm would leave them, the elbows would stand out like wings.
                const Frame& hips=p.bone[HIPS];
                out=unit(hips.x*V{1,0,1})*(i?-1.f:1.f);front=unit(hips.z*V{1,0,1}-out*dot(hips.z,out));
                V d=wrist.o-up.o;const float a=upper[i],b=fore[i],swung=std::clamp(dot(d,front)/len(d),-.6f,.75f);
                const float bend=(HANG_BEND+42*fmaxf(0,swung-.05f))*deg,l=sqrtf(a*a+b*b+2*a*b*cosf(bend));
                const float beside=std::clamp((HANG_BESIDE[who==JUNE]*(who==ADA?.62f:1.f)-dot(up.o-hips.o,out))/l,.02f,.24f);
                V to=up.o+l*(out*beside+front*(swung*.86f)-Y*root(1-beside*beside-sq(swung*.86f)));
                V move=(to-wrist.o)*hang;
                wrist.o+=move;for(auto& digit:p.finger[i])for(auto& q:digit)q.xyz+=move;
                was=mix(was,45*unit(.42f*out-front),hang);
            }
            V d=wrist.o-up.o;float l=len(d),a=upper[i],b=fore[i],most=(a+b)*.998f;
            if(l>most){float k=l/most;a*=k;b*=k;} // a last few millimetres of reach come from the shoulder blade
            l=std::max(l,fabsf(a-b)+2);
            line=unit(d);
            V pole=was-line*dot(line,was);
            // A straight arm still bends the way an elbow can.
            pole+=(chest.dir({(i?-1:1)*.35f,-.25f,-1})-line*dot(line,chest.dir({(i?-1:1)*.35f,-.25f,-1})))*3.f;
            float along=(a*a-b*b+l*l)/(2*l);
            elbow.o=up.o+line*along+unit(pole)*root(a*a-along*along);
            if(hang>0){ // the hand goes on from the forearm, the palm towards the thigh and a little back
                V along2=unit(wrist.o-elbow.o),back=unit(out*cosf(HANG_PALM*deg)+front*sinf(HANG_PALM*deg));
                Frame easy=Frame::look(wrist.o,unit(along2-.10f*back),back);
                auto q0=simd_quaternion(axes(wrist)),q1=simd_quaternion(axes(easy));
                auto turn=simd_mul(simd_slerp(q0,q1,hang),simd_inverse(q0));
                for(auto& digit:p.finger[i])for(auto& q:digit)q.xyz=wrist.o+simd_act(turn,q.xyz-wrist.o);
                wrist={wrist.o,simd_act(turn,wrist.x),simd_act(turn,wrist.y),simd_act(turn,wrist.z)};
            }
        }
        return p;
    }
};
// Where every slice of the body has gone.
struct Rig {
    Turn bone[BONE_COUNT];
    Rig()=default;
    Rig(const Body& b,const Pose& p){
        auto whole=[&](int to,int joint){
            bone[to].r=simd_mul(axes(p.bone[joint]),simd_transpose(axes(b.bind[joint])));
            bone[to].t=p.bone[joint].o-simd_mul(bone[to].r,b.bind[joint].o);
        };
        auto facing=[](const Frame& f){V z=unit(V{f.z.x,0,f.z.z},Z);return simd_matrix(cross(Y,z),Y,z);};
        bone[B_FALL].r=simd_mul(facing(p.bone[HIPS]),simd_transpose(facing(b.bind[HIPS])));
        bone[B_FALL].t=p.bone[HIPS].o-simd_mul(bone[B_FALL].r,b.bind[HIPS].o);
        whole(B_HIPS,HIPS);whole(B_SPINE,SPINE);whole(B_CHEST,CHEST);whole(B_NECK,NECK);whole(B_HEAD,HEAD);
        for(int i=0;i<2;i++){
            int base=B_LEFT+i*B_SIDE,c=i?CLAV_R:CLAV_L,h=i?THIGH_R:THIGH_L;
            auto& chest=bone[B_CHEST];
            bone[base+B_CLAV].r=chest.r;
            bone[base+B_CLAV].t=p.bone[c].o-simd_mul(chest.r,b.bind[c].o);
            limb(b,p,c+1,base+B_ARM,base+B_FORE,base+B_HAND,chest.r,b.hinge[i],false);
            limb(b,p,h,base+B_LEG,base+B_SHIN,base+B_FOOT,bone[B_HIPS].r,b.hinge[2+i],true);
        }
    }
    void limb(const Body& b,const Pose& p,int j,int first,int second,int end,simd_float3x3 trunk,V n0,bool leg){
        const Frame *q=b.bind+j,*f=p.bone+j;
        V u0=unit(q[1].o-q[0].o),f0=unit(q[2].o-q[1].o),u=unit(f[1].o-f[0].o),w=unit(f[2].o-f[1].o);
        auto tip=simd_mul(axes(f[2]),simd_transpose(axes(q[2])));
        auto hung=simd_mul(swing(simd_mul(trunk,u0),u),trunk); // carried by the trunk, then swung with no twist of its own
        // The hinge: from the bend while there is one, otherwise between what the trunk and the far end ask for.
        V bend=cross(u,w),lazy=simd_mul(hung,n0),far=simd_mul(tip,n0);
        far=unit(far-w*dot(w,far));
        float sure=ss(.06f,leg?.42f:.30f,len(bend));
        V rough=unit(lazy*(leg?.5f:1.f)+far*(leg?1.f:.35f));
        V side=unit(bend,rough);
        if(leg&&dot(side,rough)<0)side=-side; // a knee never opens the other way
        V n=unit(rough*(1-sure)+side*sure,rough);
        auto turned=[&](V axis0,V axis,V hinge){ // keep the bone exactly, the hinge as near as it can be
            return simd_mul(basis(axis,hinge),simd_transpose(basis(axis0,n0)));
        };
        V nu=n-u*dot(u,n),nw=n-w*dot(w,n);
        float twist=around(u,lazy,nu);
        auto place=[&](int k,simd_float3x3 r,int joint){bone[k].r=r;bone[k].t=p.bone[joint].o-simd_mul(r,b.bind[joint].o);};
        for(int s=0;s<4;s++)place(first+s,simd_mul(spin(u,twist*s*.25f),hung),j);
        auto lower=turned(f0,w,nw);
        auto rel=simd_quaternion(simd_mul(tip,simd_transpose(lower)));
        float roll=2*atan2f(dot(simd_imag(rel),w),simd_real(rel));
        roll-=tau*roundf(roll/tau);
        for(int s=0;s<4;s++)place(second+s,simd_mul(spin(w,roll*s*.25f),lower),j+1);
        place(end,tip,j+2);
    }
    // A point that several bones carry.
    V at(V p,const uint8_t* k,const float* w)const{
        V out{};for(int i=0;i<4;i++)if(w[i]>0)out+=bone[k[i]].at(p)*w[i];
        return out;
    }
    Turn blend(const uint8_t* k,const float* w)const{
        Turn m;m.r=simd_matrix(V{},V{},V{});
        for(int i=0;i<4;i++)if(w[i]>0){m.r=simd_add(m.r,simd_mul(w[i],bone[k[i]].r));m.t+=bone[k[i]].t*w[i];}
        return m;
    }
};
} // namespace jf::figure
