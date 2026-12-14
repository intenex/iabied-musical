// Sample the same millimetre surfaces used by the actor, before projection.
// Each response is a uint32 point count followed by unpadded float32 XYZs.
#include "subject.hpp"
#include <array>

namespace jf::reference {
using Samples=vector<float>;
void put(Samples& result,V p){result.insert(result.end(),{p.x,p.y,p.z});}

std::array<V,4> pinna(Role id){
    // Ear shape is static in skull space. Evaluate each extremum once.
    Mesh mesh;
    subject(id,{}).ears(mesh);
    std::array<V,4> edges{};
    int index=0;
    for(float side:{-1.f,1.f})for(float sign:{1.f,-1.f}){
        auto& v=edges[index++];
        for(auto& item:mesh.v)
            if(item.p.x*side>0&&item.p.y*sign>v.y*sign)v=item.p.xyz;
    }
    return edges;
}

// Locate the apparent pupil on the moving eye, in the same coordinates as
// the other landmarks. Solve st == 0 in the corneal shader by fixed-point
// iteration. The two final shear operations leave the origin unchanged.
V pupil(const Head& h,float side,V eye,float x0,float y0){
    float x=x0,y=y0;
    const float* k=h.detail&&h.detail->orbit.active?
        h.detail->orbit.lens.data()+(side>0?4:0):nullptr;
    P radius0=h.irisAxes();
    if(k){radius0.x+=k[0];radius0.y+=k[1];}
    float shearX=k?k[2]:0,shearY=k?k[3]:0;
    auto cap=[&](float u,float v){
        return V{u,v,h.cornea(u,v)+.33f-2.06f*ss(.881f,.999f,h.e.blink)};
    };
    for(int i=0;i<5;i++){
        float dx=x-side*h.eyeX;
        V n=unit(V{dx/28+side*.21f,y/28,1});
        V p=h.fitted(cap(x,y),&n);
        V view=unit(eye-p);
        V tx=h.fitted(cap(x+.2f,y))-h.fitted(cap(x-.2f,y));
        V ty=h.fitted(cap(x,y+.2f))-h.fitted(cap(x,y-.2f));
        float q=dx/h.eyeR;
        float jac=(1+.083f*(sq(q)+(x-x0)*2*q/h.eyeR))*radius0.y/radius0.x;
        float u=dot(view,unit(tx-ty*(shearY*jac)));
        float v=dot(view,unit(ty-tx*(shearX/jac)));
        float lateral=ss(.533f,.949f,fabsf(u));
        float shift=.092f*(.82f+.18f*sat(dot(n,view)));
        float radius=(h.man?.346f:.235f)*sq(u)-(h.man?.051f:.035f)*lateral;
        float stx=shift*u+(h.man?-.142f:.027f)*u/((1+.139f*lateral)*(1-radius));
        float sty=shift*v-(h.man?.051f*v/(1+.008f*lateral):0);
        float ix=(stx-shearX*sty)/(1-shearX*shearY);
        float iy=sty-shearY*ix;
        x=x0+ix*radius0.x/(1+.083f*sq(q));
        y=y0+iy*radius0.y;
    }
    return h.fitted(cap(x,y));
}

void landmarks(const Head& h,Samples& result,bool curves,const V* eye=nullptr){
    static const auto june=pinna(JUNE),felix=pinna(FELIX);
    auto& e=h.e;
    auto out=[&](V v){put(result,h.fitted(v));};
    auto skin=[&](float x,float y,bool lip=true){
        return h.skin(asinf(std::clamp(x/h.width(y),-.999f,.999f)),y,y>0,lip).p.xyz;
    };
    auto eyelid=[&](float x,bool upper){
        auto eye=h.orbit(x);
        float y=upper?eye.upper:eye.lower;
        return V{x,y,h.cornea(x,y)+.88f};
    };
    auto lipX=[&](float t){return t*h.mouthWidth()*h.lipOpening()+h.mouthCenter();};

    // 0..15. Eye corners, lateral alae, tip, base, oral commissures,
    // midline, inferior chin, and the superior and inferior ear points.
    for(float side:{-1.f,1.f})for(float edge:{-1.f,1.f}){
        float x=side*h.eyeX+h.eyeR*edge;
        auto o=h.orbit(x);
        out(V{x,o.upper,h.cornea(x,o.upper)+.77f});
    }
    float tip=h.tipY();
    for(float s:{-1.f,1.f})out(skin(s*(h.man?19.77f:14.97f),tip-1.92f));
    out(skin(0,tip));out(skin(0,tip-(h.man?11.93f:11.27f)));
    for(float s:{-1.f,1.f})out(skin(lipX(s),h.mouthY));
    out(mix(skin(0,h.mouthY,false),skin(0,h.mouthY,true),.5f));
    out(skin(0,-112.999f,false));
    for(auto v:h.man?felix:june)out(v);

    // 16..31. Eye aim, aperture, brow arc and the two sides of the lip seal.
    for(float s:{-1.f,1.f}){
        float x=s*h.eyeX+h.irisShift()+h.irisTravel()*e.gazeX-s*h.vergence();
        float y=h.irisCenter(s)+h.verticalTravel()*e.gazeY;
        if(eye)put(result,pupil(h,s,*eye,x,y));
        else out(V{x,y,h.cornea(x,y)+.33f});
    }
    for(float side:{-1.f,1.f})for(bool upper:{true,false})out(eyelid(side*h.eyeX,upper));
    for(float s:{-1.f,1.f})for(float t:{.066f,.426f,.73f,.94f})out(h.browPoint(s,t));
    out(skin(0,h.mouthY,true));out(skin(0,h.mouthY,false));
    if(!curves)return;

    // Sample full curves for tracking the motion between key poses.
    for(bool upper:{true,false})for(int i=-16;i<=16;i++)
        out(skin(lipX(i/16.f),h.mouthY,upper));
    for(float s:{-1.f,1.f})for(bool upper:{true,false})for(int i=-8;i<=8;i++)
        out(eyelid(s*h.eyeX+h.eyeR*(i/8.f),upper));
}

void contour(const Head& h,Samples& result){
    for(int i=0;i<=163;i++){
        float y=-113.f+float(i)*.81f;
        if(i<7)y=-113.f+5.67f*sq(i/7.f);
        for(int j=0;j<324;j++){
            float theta=j*tau/324;
            put(result,h.fitted(h.skin(theta,y,y>0,y>h.mouthY).p.xyz));
        }
    }
    Mesh m;
    h.ears(m);
    for(auto& vertex:m.v)put(result,h.fitted(vertex.p.xyz));
}
// A geometric support point for the small moving shadow under each ala.
// Find the inner wall with the same coordinates used for skin pigment.
// This point does not replace the independent visible-shadow measurement.
V nasalFloor(const Head& h,float side){
    auto weight=[&](float x,float y){
        float w=0;
        h.nostril(x,y,&w);
        return w;
    };
    float x=side*(h.man?11.f:7.f),y=h.tipY()-7.f;
    for(float step:{1.4f,.7f,.35f,.175f,.0875f,.04375f,.022f,.011f}){
        float best=weight(x,y),bx=x,by=y;
        for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
            float a=x+step*i,b=y+step*j,q=weight(a,b);
            if(q>best){best=q;bx=a;by=b;}
        }
        x=bx;y=by;
    }
    // Invert the displacement from the philtrum and the upper lip.
    float v=y,theta=asinf(x/h.width(y));
    for(int i=0;i<7;i++){
        float sn=sinf(theta),xm=h.width(h.mouthY)*sn;
        auto l=h.lips(xm);
        float alpha=ss(34,0,fabsf(v-h.mouthY))*ss(1.72f,1.03f,l.q);
        alpha*=1-.675f*ss(11.1f,22.9f,v-h.mouthY)*ss(25,11,fabsf(x));
        v=y-alpha*(l.top-h.mouthY);
        theta=asinf(x/mix(h.width(v),h.width(h.mouthY),alpha));
    }
    return h.fitted(h.skin(theta,v,false,true).p.xyz);
}
void run(){
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    int mode,id;
    Samples result;
    while(std::cin>>mode){
        if(!(std::cin>>id))throw std::runtime_error("Missing subject");
        Head h=subject(role(id),expression());
        Articulation detail;
        bool perimeter=mode>=32&&mode<40;
        if(mode>=40&&mode<48){
            h.detail=h.movement.get();
            mode-=40;
        }
        if(mode>=8&&mode<40){
            readDetail(detail,h,mode>=16,mode>=24,perimeter);
            mode%=8;
        }
        result.clear();
        switch(mode){
            case 0:case 1:landmarks(h,result,mode==1);break;
            case 4:case 5:{
                V eye;
                for(int i=0;i<3;i++){float q;read(q);eye[i]=q;}
                landmarks(h,result,mode==5,&eye);
                break;
            }
            case 7:
                for(float s:{-1.f,1.f})put(result,nasalFloor(h,s));
                break;
            case 6:
                for(auto [center,radius]:perimeter?FacialCage::perimeter(h.man):FacialCage::rig(h.man)){
                    put(result,center);
                    put(result,radius);
                }
                break;
            case 2:contour(h,result);break;
            case 3:
                for(float side:{-1.f,1.f})for(int i=0;i<=40;i++){
                    float t=i/40.f;
                    for(float rise:{0.f,1.f})put(result,h.fitted(h.browPoint(side,t,rise)));
                }
                break;
            default:throw std::runtime_error("Unknown sampling mode");
        }
        uint32_t n=uint32_t(result.size()/3);
        if(fwrite(&n,sizeof(n),1,stdout)!=1||fwrite(result.data(),sizeof(float),result.size(),stdout)!=result.size())
            throw std::runtime_error("Cannot write measured surfaces");
        fflush(stdout);
    }
    if(!std::cin.eof())throw std::runtime_error("Invalid study");
}
} // namespace jf::reference
int main(){
    try{jf::reference::run();return 0;}
    catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
}
