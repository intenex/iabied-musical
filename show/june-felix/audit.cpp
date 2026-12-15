// CPU visibility check. Tests the actual mesh of the set and approximate
// moving occluders. It is intentionally conservative at silhouettes. Inspect
// flagged footage in the contact sheets before deciding to change the shot.
#include "sequence.hpp"
#include <iostream>
#include <numeric>

using namespace jf;
struct Bounds {
    V lo=vec(1e8),hi=vec(-1e8);
    void include(V p){lo=simd_min(p,lo);hi=simd_max(p,hi);}
    bool hit(V origin,V inv)const{
        V a=(lo-origin)*inv,b=(hi-origin)*inv;
        return std::max(0.f,simd_reduce_max(simd_min(a,b)))<=std::min(1.f,simd_reduce_min(simd_max(a,b)));
    }
};
struct Occluders {
    struct Triangle {V a,d,e,center;};
    struct Node {Bounds box;int left=-1,right=-1,start=0,end=0;};
    vector<Triangle> triangles;
    vector<Node> nodes;
    int split(int a,int b){
        int idx=nodes.size();
        nodes.emplace_back();
        Bounds centroids,points;
        for(int i=a;i<b;i++){
            auto& q=triangles[i];centroids.include(q.center);
            points.include(q.a);points.include(q.a+q.d);points.include(q.a+q.e);
        }
        nodes[idx].box=points;
        if(b-a<9){nodes[idx].start=a;nodes[idx].end=b;return idx;}
        V size=centroids.hi-centroids.lo;
        int axis=size.x>=size.y&&size.x>=size.z?0:size.y>=size.z?1:2;
        int m=(a+b)/2;
        std::nth_element(triangles.begin()+a,triangles.begin()+m,triangles.begin()+b,
            [axis](auto& s,auto& t){return s.center[axis]<t.center[axis];});
        int left=split(a,m),right=split(m,b);
        nodes[idx].left=left;nodes[idx].right=right;
        return idx;
    }
    Occluders(){
        Mesh g;Apartment(g).fixed();
        for(int i=0;i<int(g.tri.size());i+=3){
            V a=g.v[g.tri[i]].p.xyz,b=g.v[g.tri[i+1]].p.xyz,c=g.v[g.tri[i+2]].p.xyz;
            if(len(cross(b-a,c-a))>.001f)
                triangles.push_back({a,b-a,c-a,(a+b+c)/3.f});
        }
        split(0,int(triangles.size()));
    }
    bool hit(int n,V origin,V d,V inv)const{
        auto& q=nodes[n];
        if(!q.box.hit(origin,inv))return false;
        if(q.left>=0)return hit(q.left,origin,d,inv)||hit(q.right,origin,d,inv);
        for(int i=q.start;i<q.end;i++){
            auto& tri=triangles[i];
            V p=cross(d,tri.e);
            float det=dot(p,tri.d);
            if(fabsf(det)<.000001f)continue;
            V s=origin-tri.a;
            float u=dot(s,p)/det;
            if(u<0||u>1)continue;
            V t=cross(s,tri.d);
            float v=dot(d,t)/det;
            if(v<0||u+v>1)continue;
            float z=dot(tri.e,t)/det;
            if(z>0&&z<1)return true;
        }
        return false;
    }
};
struct Test {
    const Occluders& wall;
    const Action& a;
    Lens lens;
    Frame cam;
    float aspect,scale;
    P project(V p)const{
        V l=cam.local(p);
        return P{.5f,.5f}+P{l.x,-aspect*l.y}*scale/std::max(.1f,-l.z);
    }
    // Return the first material category blocking an eye or mouth sample.
    char block(V target,int id)const{
        V start=cam.o+unit(target-cam.o)*12;
        V dir=target-start;
        auto inv=[](V v){
            return V{1.f/(v.x+.00001f),1.f/(v.y+.00001f),1.f/(v.z+.00001f)};
        };
        if(wall.hit(0,start,dir,inv(dir)))return 'W';
        auto box=[&](Frame f,V center,V radius){
            V from=f.local(start)-center;
            return Bounds{-radius,radius}.hit(from,inv(f.local(target)-center-from));
        };
        if(box(entranceHinge(a.door),V{450,1025,-28},V{449,1023,27}))return 'D';
        if(box(freezerHinge(a.freezer),V{-315,1582,70},V{328,272,38}))return 'R';
        for(int j=0;j<COUNT;j++){
            if(!a.prop[j].visible)continue;
            Frame m=a.prop[j].model;
            switch(j){
                case LETTER:if(box(m,V{0,148,0},V{105,148,2}))return 'P';break;
                case LAPTOP:if(a.screen>0&&box(m.offset({0,21,-108}).turn(X,-.35f),V{0,107,0},V{160,107,6}))return 'L';break;
                case BOX:if(box(m,V{0,124,0},V{181,124,140}))return 'B';break;
                case PHONE:if(box(m,V{0,4,0},V{37,5,77}))return 'T';break;
                case KETTLE:if(box(m,V{0,83,0},V{96,83,96}))return 'K';break;
                default:break;
            }
        }
        auto sphere=[&](V o,float r){
            float u=dot(o-start,dir)/dot(dir,dir);
            return len(o-start-sat(u)*dir)<r;
        };
        for(int i=0;i<4;i++){
            auto& p=a.actor[i];
            if(!p.visible)continue;
            auto b=p.bone;
            if(i!=id){
                if(sphere(a.mark(Role(i))+Y*35,124))return 'H';
                if(sphere(b[CHEST].o,150)||sphere(b[SPINE].o,144))return 'C';
                if(sphere(b[UPPER_L].o,69)||sphere(b[UPPER_R].o,69))return 'S';
            }
            for(int k:{UPPER_L,UPPER_R}){
                V x=b[k].o,y=b[k+1].o,z=b[k+2].o;
                float s=i==ADA?.68f:i==OKAFOR?1.16f:1;
                if(sphere(mix(x,y,.5f),63*s)||sphere(y,55*s)||sphere(mix(y,z,.47f),42*s)||
                   sphere(z+b[k+2].z*56*s,40*s))return i==id?'F':'A';
            }
        }
        return '-';
    }
    void actor(int id,Role r,const Take& take)const{
        auto& p=a.actor[r];auto f=p.skull(r);
        V eyes=a.eyes(r);
        auto center=project(eyes);
        float top=project(f.at({0,r==JUNE?155.f:136.f,-36})).y;
        float bottom=project(f.at({0,-112,54})).y;
        float facing=dot(unit(cam.o-eyes),p.bone[HEAD].z);
        V left=f.at({-31,0,70}),right=f.at({31,0,70}),mouth=f.at({0,-67,81});
        char l=block(left,r),b=block(right,r),c=block(mouth,r);
        auto sh=a.shot;
        printf("%s,%d,%.3f,%.2f,%d,%d,%d,%.3f,%.3f,%.3f,%.3f,%.3f,%c%c%c,%.1f,%.1f,%.1f,%.1f\n",
            take.id.c_str(),id,a.time,sh.start,int(sh.kind),int(sh.lead),int(r),
            center.x,center.y,top,bottom,facing,l,b,c,cam.o.x,cam.o.y,cam.o.z,lens.width);
    }
};
// These files play consecutively with no dissolve. Check the entire
// moving mesh, including hair and cloth, on both sides of the edit. UVs
// differ on purpose because the opening type has its own artwork.
void checkJoin(float aspect){
    Sequence left("00",aspect,1),right("01",aspect,1);
    auto& a=left.frame(int(left.take.frames.size())-1);
    auto& b=right.frame(0);
    if(a.mesh.tri!=b.mesh.tri||a.mesh.v.size()!=b.mesh.v.size())
        throw std::runtime_error("The opening shot changes topology at the join");
    for(size_t k=0;k<a.mesh.v.size();k++)
        if(!simd_all(a.mesh.v[k].p==b.mesh.v[k].p)||!simd_all(a.mesh.v[k].n==b.mesh.v[k].n))
            throw std::runtime_error("Opening pose differs at vertex "+std::to_string(k));
    auto& x=a.lens;
    auto& y=b.lens;
    if(!simd_all(x.eye==y.eye)||!simd_all(x.target==y.target)||x.width!=y.width||
       x.aperture!=y.aperture||x.roll!=y.roll||x.focus!=y.focus)
        throw std::runtime_error("The camera moves at the join");
    fprintf(stderr,"Overture to Offer %.4f: matched lens, %zu vertices and normals\n",
            aspect,a.mesh.v.size());
}
int main(int argc,char** argv){
    try{
        if(argc<3)throw std::runtime_error("audit ASPECT ID ...");
        float aspect=atof(argv[1]);
        Occluders walls;
        printf("id,frame,t,shot,kind,lead,role,x,y,top,bottom,facing,block,cx,cy,cz,width\n");
        for(int t=2;t<argc;t++){
            if(string(argv[t])=="00")checkJoin(aspect);
            Take take(argv[t]);rehearse(take);
            Coverage camera(take,aspect);
            for(int i=0;i<int(take.frames.size());i++){
                auto& a=take.at(i);
                if(a.shot.kind==INSERT||a.blackout>.97f||(take.id=="00"&&a.time<8.3f))continue;
                Lens lens=camera.cover(a);
                Action staged=a;staged.shot=camera.shot(a);
                Test q{walls,staged,lens,lens.frame(),aspect,len(lens.eye-lens.target)/lens.width};
                for(int k=0;k<4;k++)if(a.actor[k].visible)q.actor(i,Role(k),take);
            }
        }
    }catch(const std::exception& e){fprintf(stderr,"audit: %s\n",e.what());return 1;}
}
