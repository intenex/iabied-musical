// Check the original triangle surfaces in each posed sleeve. Test the
// forearm through the roll, both faces of the bend and the cuff itself.
// The inward return inside the cuff deliberately meets the forearm.
#include "sequence.hpp"
#include "curtain/call.hpp"
#include <filesystem>
using namespace jf;

namespace {
struct Bounds {
    V low{1e5,1e5,1e5},high{-1e5,-1e5,-1e5};
    void add(V v){low=simd_min(low,v);high=simd_max(high,v);}
    bool meets(const Bounds& b)const{return simd_all(low<b.high)&&simd_all(high>b.low);}
};
enum Part {CLOTH,ROLL,FOREARM,FRONT};
struct Cell {
    V v[4];
    Bounds box;
    int x,y;
};
struct Block {
    Cell cells[16];
    Bounds box;
    unsigned count=0;
    Part part;
    int around;
};
// A proper segment crossing must be interior to a triangle. Leave
// endpoint, coplanar and tangential touches alone.
bool pierces(V a,V b,V p,V e,V f){
    V u=e-p,v=f-p,d=p-a,r=b-a;
    V normal=cross(u,v);
    float det=dot(normal,r);
    if(fabsf(det)<.00001f)return false;
    float t=dot(d,normal)/det;
    if(t<.0002f||t>.9998f)return false;
    V h=cross(d,r);
    float s=dot(h,v)/det,w=-dot(h,u)/det;
    return s>.0001f&&w>.0001f&&s+w<.9999f;
}
bool cuts(const Cell& a,const Cell& b){
    for(auto [i,j]:{std::pair{0,1},{1,2},{2,3},{3,0},{0,2}}){
        if(pierces(a.v[i],a.v[j],b.v[0],b.v[1],b.v[2]))return true;
        if(pierces(a.v[i],a.v[j],b.v[0],b.v[2],b.v[3]))return true;
    }
    return false;
}
struct Probe {
    Mesh mesh;
    vector<Block> blocks;
    Probe(){mesh.charted=true;blocks.reserve(1000);}
    void add(Mesh::Chart chart,Part part,int first){
        auto [base,nu,stop]=chart;
        for(int j=first;j<stop;j+=4)for(int i=0;i<nu;i+=4){
            auto& block=blocks.emplace_back();
            block.part=part;
            block.around=nu;
            for(int r=j;r<std::min(j+4,stop);r++)for(int k=i;k<std::min(i+4,nu);k++){
                auto& cell=block.cells[block.count++];
                cell.x=k;cell.y=r;
                int o=base+r*(nu+1)+k,l=0;
                for(int index:{o,o+1,o+nu+2,o+nu+1}){
                    V pt=cell.v[l++]=mesh.v[index].p.xyz;
                    cell.box.add(pt);
                    block.box.add(pt);
                }
            }
        }
    }
    void build(const Pose& pose,Role role,int side){
        mesh.reset();
        blocks.clear();
        Costume shirt(mesh,role,pose);
        const Frame* b=pose.bone+(side?UPPER_R:UPPER_L);
        shirt.limb(b[0].o,b[1].o,b[2].o,side?-1:1,true);
        Hand(mesh,pose,shirt.face,shirt.w,side).sweep(&shirt.fit);
        int parts=0;
        for(auto chart:mesh.charts){
            auto [base,nu,nv]=chart;
            // Exclude the cap, where the shoulder meets the shirt front.
            if(!base){add(chart,CLOTH,nv/5);parts++;}
            if(nu==46&&nv==14){add(chart,ROLL,0);parts++;}
            if(nu==72&&nv==82){add(chart,FOREARM,0);parts++;}
        }
        if(parts!=3)throw std::runtime_error("Check sleeve topology");
        if(role==JUNE){
            // Sample the shirt between the cardigan fronts. The opening
            // spans about 12 cells on the 98 by 54 shirt. Include the
            // fabric beneath both edges, up to the knitted collar seam.
            mesh.reset();
            mesh.patch(20,21,[&](float u,float v){
                float a=((39+roundf(u*20))/98-.5f)*tau;
                float t=(32+roundf(v*21))/54;
                return Vertex(shirt.trunk(a,t,0),shirt.tee,Q{a*128,t*441,0,0});
            },true);
            add(mesh.charts[0],FRONT,0);
        }else{
            // Felix presses the forearm across both fronts as he cups
            // his drink. The tail can also catch the wrist in a turn.
            // Use the same two grids and side openings as Costume::tops.
            mesh.reset();
            mesh.patch(136,72,[&](float u,float t){
                float a=mix(shirt.edge(t,1),tau-shirt.edge(t,-1),u);
                return Vertex(shirt.trunk(a,t,1),shirt.outer,Q{a*152,t*481,0,0});
            });
            mesh.patch(98,54,[&](float u,float t){
                float a=(u-.5f)*tau;
                return Vertex(shirt.trunk(a,t,0),shirt.tee,Q{a*128,t*441,0,0});
            },true);
            for(auto& c:mesh.charts)add(c,FRONT,0);
        }
    }
    void check(int* hits,int* separation)const{
        for(auto& a:blocks)for(auto& b:blocks){
            if(&b>&a)break;
            if(a.part==FOREARM&&b.part==FOREARM)break;
            if(b.part==FRONT)break;
            if(!a.box.meets(b.box))continue;
            for(unsigned i=0;i<a.count;i++){
                const auto& p=a.cells[i];
                if(!p.box.meets(b.box))continue;
                for(unsigned j=0;j<(&a==&b?i:b.count);j++){
                    const auto& q=b.cells[j];
                    if(!p.box.meets(q.box))continue;
                    // The front joins the upper sleeve. Only the lower
                    // sleeve and the exposed side of the roll and forearm
                    // pass freely over the shirt during a reach.
                    if(a.part==FRONT){
                        if(q.y<=(b.part==CLOTH?(highDetail?42:33):0))continue;
                        if(cuts(p,q)||cuts(q,p))++hits[5+b.part];
                        continue;
                    }
                    int dx=abs(p.x-q.x),dy=abs(p.y-q.y);
                    if(a.part==b.part&&dy<=1&&(dx<=1||dx>=a.around-1))continue;
                    if(!cuts(p,q)&&!cuts(q,p))continue;
                    int k=a.part*(a.part+1)/2+b.part;
                    ++hits[k];
                    if(a.part==b.part)separation[a.part]=std::max(separation[a.part],dy);
                }
            }
        }
    }
};
bool inspect(const string& id){
    Take take(id);
    if(id=="20")curtain::Call::prepare(take);
    else Book::prepare(take);
    Probe p;
    int n=0,error=0;
    for(int i=0;i<int(take.frames.size());i++){
        for(auto role:{JUNE,FELIX}){
            const auto& pose=take.frames[i].actor[role];
            if(!pose.visible)continue;
            for(int side:{0,1}){
                p.build(pose,role,side);
                int h[8]{},gap[2]{};
                p.check(h,gap);
                ++n;
                if(h[0]+h[1]+h[2]+h[3]+h[4]+h[5]+h[6]+h[7]){
                    printf("%s,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d\n",id.c_str(),i,int(role),side,
                        h[0],h[1],h[2],h[3],h[4],h[5],h[6],h[7],gap[0],gap[1]);
                    ++error;
                }
            }
        }
    }
    fprintf(stderr,"%s %d sleeves %d intersecting poses\n",id.c_str(),n,error);
    return n>0&&!error;
}
}
int main(int argc,char**argv){
    try{
        puts("id,frame,role,hand,cloth,roll_cloth,roll,arm_cloth,arm_roll,shirt_cloth,shirt_roll,shirt_arm,cloth_gap,roll_gap");
        bool ok=true;
        vector<string> ids(argv+1,argv+argc);
        if(ids.empty()){
            namespace fs=std::filesystem;
            for(const auto& file:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
                auto stem=file.path().stem().string();
                if(file.is_regular_file()&&stem.starts_with("book-")&&file.path().extension()==".pose")
                    ids.push_back(stem.substr(5));
            }
            if(fs::exists(Take::prefix("20")+".pose"))ids.push_back("20");
            if(ids.empty())throw std::runtime_error("No baked book poses found");
            std::sort(ids.begin(),ids.end());
        }
        for(auto& id:ids)ok&=inspect(id);
        return ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-sleeves: %s\n",e.what());
        return 1;
    }
}
