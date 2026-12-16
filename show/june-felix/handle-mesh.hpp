#pragma once
#include "interior.hpp"

// Measure the skinned palm and fingers against the actual triangles of
// each handle. Negative distance means the nearest triangle sees the
// back of the sample. The fixture defines a rigid frame in mm. 99 is
// the reporting ceiling outside a four millimetre search margin.
namespace jf::fixtures {
struct Triangle {
    V a,b,c,normal;
    V closest(V v)const{
        V u=unit(cross(b-a,c-a));
        V p=v-u*dot(v-a,u);
        if(dot(u,cross(b-a,p-a))>=0&&dot(u,cross(c-b,p-b))>=0&&dot(u,cross(a-c,p-c))>=0)
            return p;
        auto edge=[v](V x,V y){
            V d=y-x;
            return x+d*sat(dot(v-x,d)/dot(d,d));
        };
        V near=edge(a,b);
        for(V test:{edge(b,c),edge(c,a)})if(dot(v-test,v-test)<dot(v-near,v-near))near=test;
        return near;
    }
};
struct Bounds {
    V lo=vec(1e6f),hi=-vec(1e6f);
    int begin=0,end=0,left=0,right=0;
    float square(V p)const{
        V d=simd_max(V{},simd_max(lo-p,p-hi));
        return dot(d,d);
    }
};
struct Handle {
    vector<Triangle> faces;
    vector<Bounds> cells;
    int divide(int begin,int end){
        int next=int(cells.size());
        cells.emplace_back();
        Bounds node;
        node.begin=begin;node.end=end;
        for(int i=begin;i<end;++i)for(V p:{faces[i].a,faces[i].b,faces[i].c}){
            node.lo=simd_min(node.lo,p);
            node.hi=simd_max(node.hi,p);
        }
        if(end-begin>8){
            V size=node.hi-node.lo;
            int k=size.x<size.y?1:0;
            if(size.z>size[k])k=2;
            int middle=(begin+end)/2;
            auto order=[k](const Triangle& a,const Triangle& b){
                return a.a[k]+a.b[k]+a.c[k]<b.a[k]+b.b[k]+b.c[k];
            };
            std::nth_element(faces.begin()+begin,faces.begin()+middle,faces.begin()+end,order);
            node.left=divide(begin,middle);node.right=divide(middle,end);
        }
        cells[next]=node;
        return next;
    }
    // Locate the relevant surface by its first ring in prop space.
    Handle(const Mesh& m,Frame fixture,V start){
        for(auto chart:m.charts){
            if(chart.nu<3||chart.nv<2)continue;
            V p{};
            for(int j=0;j<chart.nu;j++)p+=fixture.local(m.v[chart.base+j].p.xyz);
            if(len(p/float(chart.nu)-start)>.01f)continue;
            size_t end=chart.base+(chart.nu+1)*(chart.nv+1);
            for(size_t j=0;j<m.tri.size();j+=3){
                if(m.tri[j]<chart.base||m.tri[j]>=end)continue;
                const auto& x=m.v[m.tri[j]];
                const auto& y=m.v[m.tri[j+1]];
                const auto& z=m.v[m.tri[j+2]];
                V a=fixture.local(x.p.xyz),b=fixture.local(y.p.xyz),c=fixture.local(z.p.xyz);
                V area=cross(b-a,c-a);
                if(len(area)<1.e-7f)continue;
                V normal=unit(area);
                if(dot(fixture.dir(normal),x.n.xyz+y.n.xyz+z.n.xyz)<0)normal=-normal;
                faces.push_back({a,b,c,normal});
            }
        }
        if(faces.empty())throw std::runtime_error("Handle mesh missing");
        divide(0,int(faces.size()));
    }
    void visit(int index,V v,float& limit,float& sign)const{
        const auto& node=cells[index];
        if(node.left){
            int i=node.left,j=node.right;
            if(cells[j].square(v)<cells[i].square(v))std::swap(i,j);
            if(cells[i].square(v)<limit)visit(i,v,limit,sign);
            if(cells[j].square(v)<limit)visit(j,v,limit,sign);
        }else for(int i=node.begin;i<node.end;i++){
            V d=v-faces[i].closest(v);
            if(dot(d,d)<limit){
                limit=dot(d,d);
                sign=dot(d,faces[i].normal)<0?-1:1;
            }
        }
    }
    float operator()(V v)const{
        if(!std::isfinite(dot(v,v)))throw std::runtime_error("Non-finite sample");
        if(cells.front().square(v)>16)return 99.f;
        float distance=1.e6f,sign=1.f;
        visit(0,v,distance,sign);
        return sign*sqrtf(distance);
    }
};
} // namespace jf::fixtures
