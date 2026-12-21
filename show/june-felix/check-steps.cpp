// Clearances in millimetres in the kitchen. Check both sides of each
// shoe, the actual hems and knees, including the unseen side of a chair.
// The woodwork uses rounded boxes and rods from Interior, so this is a
// fit check against the set dimensions, not a triangle intersection test.
#include "direction.hpp"
#include "wardrobe.hpp"
using namespace jf;

namespace {
float rod(V p,V a,V b,float r){
    V v=b-a;
    return len(p-a-v*sat(dot(p-a,v)/dot(v,v)))-r;
}
float block(V p,V half,float r){
    V q=simd_abs(p)-half+r;
    return len(simd_max(q,V{}))+std::min(simd_reduce_max(q),0.f)-r;
}
float table(V v){
    V p=simd_abs(v);
    static const Frame post=Frame{{485,593,330}}.turn(Z,.035f).turn(X,-.036f);
    V q=post.local(p);
    float d=block(q+Y*299,V{28.5f,299,28.5f},6.3f);
    if(v.y<465)return d;
    return std::min({d,block(q+Y*88,V{29.5f,5.5f,29.5f},4),
                     block(p-V{0,611,0},V{550,19,390},14),
                     block(p-V{0,557,324},V{485,38,14},3.2f),
                     block(p-V{470,557,0},V{16,38,331},3)});
}
float chair(V v){
    V p=simd_abs(v);
    float u=sat((372-p.y)/370.5f);
    float r=21-8*u+2.03f*bell((u-.098f)/.043f)+1.9f*bell((u-.466f)/.063f)+.83f*sinf(u*6.4f);
    return std::min({rod(p,V{166,372,153},V{199,1.5f,188},r),
                     rod(p,V{183,171,0},V{183,171,172},12),
                     rod(p,V{0,207,168},V{182,207,168},10),
                     block(p-V{164,344,0},V{10.5f,18.5f,152.5f},3.7f),
                     block(p-V{0,344,156},V{161.5f,19,11},3.2f)});
}
Frame seat(V p){return Frame{{p.x,0,p.y}}.turn(Y,p.z);}
struct Closest {
    float gap=999;
    int at=-1,foot=-1;
    void sample(float d,int i,int j){
        if(!std::isfinite(d))throw std::runtime_error("Invalid leg geometry");
        if(d<gap){gap=d;at=i;foot=j;}
    }
    bool check(const char* what,float limit)const{
        if(gap<limit){
            fprintf(stderr,"%s at frame %.2f, %s %s %.3f mm\n",what,.25f*at,
                    foot<2?"June":"Felix",foot%2?"right":"left",gap);
            return false;
        }
        return true;
    }
};
struct Shoe {
    vector<V> points;
    float radius=0;
    Shoe(Role who,int side){
        Mesh model;
        Footwear{model,who,side?-1:1}.build();
        for(const auto& vertex:model.v){
            points.push_back(vertex.p.xyz);
            radius=std::max(radius,len(points.back()));
        }
    }
    // The extreme vertex along a proposed separating axis.
    V edge(Frame f,V axis)const{
        V a={dot(f.x,axis),dot(f.y,axis),dot(f.z,axis)};
        float best=-1e6f;V point{};
        for(V p:points)if(dot(p,a)>best){best=dot(p,a);point=p;}
        return f.at(point);
    }
};
// Look for a plane between the two convex hulls. A positive projection
// proves clearance. A failure to find one calls for a closer inspection.
float separate(Frame a,const Shoe& left,Frame b,const Shoe& right){
    V v=a.o-b.o;
    float gap=len(v)-left.radius-right.radius;
    for(int k=0;k<40&&gap<2;k++){
        V axis=unit(v);
        V point=left.edge(a,-axis)-right.edge(b,axis);
        gap=std::max(gap,dot(point,axis));
        V span=point-v;
        if(dot(span,span)<1e-6f)break;
        v+=span*sat(-dot(v,span)/dot(span,span));
    }
    return gap;
}
bool changed(Frame a,Frame b){
    return len(a.o-b.o)+len(a.y-b.y)+len(a.z-b.z)>.00001f;
}
struct Check {
    Closest pair,shoe,cloth,cushion;
    int count=0;
    const Shoe shapes[4]={{JUNE,0},{JUNE,1},{FELIX,0},{FELIX,1}};
    Mesh fabric;
    void inspect(const Take& take){
        for(int i=0;i<int(take.frames.size());i++){
            const Action& a=take.at(i);const Action& before=take.at(i-1);
            auto heel=[](const Action& a,int j){return a.actor[j/2].bone[j%2?FOOT_R:FOOT_L];};
            bool chairsMoved=len(a.chair[0]-before.chair[0])+len(a.chair[1]-before.chair[1])>0;
            Frame chairs[2]={seat(a.chair[0]),seat(a.chair[1])};
            for(int j=0;j<4;j++){
                auto& p=a.actor[j/2];
                if(!p.visible)continue;
                count++;
                int id=j%2?FOOT_R:FOOT_L;
                Frame now=heel(a,j),prev=heel(before,j);
                bool first=i==0||!before.actor[j/2].visible;
                bool moving=changed(now,prev);
                // A turning toe can pass a chair leg between two clear
                // poses. Sample moving furniture and shoes together.
                if(first||moving||chairsMoved)for(int d=first?4:1;d<=4;d++){
                    float t=.25f*d;
                    int tick=4*(i-1)+d;
                    Frame foot=d==4?now:blend(prev,now,t);
                    for(int c=0;c<2;c++){
                        Frame wood=d==4?chairs[c]:seat(mix(before.chair[c],a.chair[c],t));
                        V p=wood.local(foot.o);
                        if(fabsf(p.x)>225+shapes[j].radius||fabsf(p.z)>216+shapes[j].radius)continue;
                        for(V pt:shapes[j].points)
                            shoe.sample(chair(wood.local(foot.at(pt))),tick,j);
                    }
                    if(table(foot.o)<shapes[j].radius+20)
                        for(V pt:shapes[j].points)shoe.sample(table(foot.at(pt)),tick,j);
                }
                // A toe can sweep through the other shoe and be clear
                // again at the next frame. Inspect the arc at 120 Hz.
                for(int k=0;k<j;k++){
                    if(!a.actor[k/2].visible)continue;
                    Frame other=heel(a,k),was=heel(before,k);
                    bool start=first||!before.actor[k/2].visible;
                    if(!start&&!moving&&!changed(other,was))continue;
                    for(int d=start?4:1;d<=4;d++){
                        float t=.25f*d;
                        pair.sample(separate(blend(prev,now,t),shapes[j],blend(was,other,t),shapes[k]),
                                    4*(i-1)+d,j);
                    }
                }
                fabric.reset();
                Costume(fabric,Role(j/2),p).limb(p.bone[id-2].o,p.bone[id-1].o,now.o,j%2?-1:1,false);
                for(const auto& vertex:fabric.v){
                    V point=vertex.p.xyz;
                    if(point.y>639)continue;
                    if(fabsf(point.x)<600&&fabsf(point.z)<440)cloth.sample(table(point),4*i,j);
                    if(point.y>440)continue;
                    for(auto& frame:chairs){
                        V v=frame.local(point);
                        if(fabsf(v.x)>265||fabsf(v.z)>260)continue;
                        if(v.y<371)cloth.sample(chair(v),4*i,j);
                        if(v.y<325||p.bone[HIPS].o.y>610)continue;
                        float x=fabsf(v.x),z=fabsf(v.z)*1.044f;
                        if(hypotf(fmaxf(0,x-174),fmaxf(0,z-174))>33)continue;
                        float height=398+3*ss(92,162,fmaxf(x,z))-2.74f*ss(145,205,v.z);
                        cushion.sample(v.y-height,4*i,j);
                    }
                }
            }
        }
    }
    bool report(const string& id)const{
        printf("%s,%d,%.4f,%.4f,%.4f,%.4f\n",id.c_str(),count,pair.gap,shoe.gap,cloth.gap,cushion.gap);
        fflush(stdout);
        bool pass=pair.check("No shoe separation",.1f);
        pass=shoe.check("Shoe against furniture",0)&&pass;
        pass=cloth.check("Trouser against furniture",0)&&pass;
        pass=cushion.check("Thigh against seat",-.15f)&&pass;
        if(!pass)fprintf(stderr,"Check %s\n",id.c_str());
        return pass;
    }
};
}

int main(int argc,char** argv){
    try{
        if(argc<2)throw std::runtime_error("Provide one or more book IDs");
        puts("id,legPoses,shoeSeparationBound,shoeFurniture,clothFurniture,seat");
        bool ok=true;
        for(int i=1;i<argc;i++){
            Take take(argv[i]);
            rehearse(take);
            Check check;
            check.inspect(take);
            ok=check.report(take.id)&&ok;
        }
        return ok?0:1;
    }catch(const std::exception& e){fprintf(stderr,"Footwork: %s\n",e.what());return 1;}
}
