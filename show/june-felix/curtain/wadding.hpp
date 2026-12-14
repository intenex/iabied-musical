#pragma once
#include "../wardrobe.hpp"
#include "../performance.hpp"

namespace jf::curtain {
// The street close-up sees under both straps. Fit a quilted facing
// between the webbing and Ada's cardigan. The pad is thinner at the
// collar and rolls down over the outside of each shoulder. The hand
// and the sun patch still sit on the original front of the strap.
inline void shoulderPads(Mesh& g,const Pose& p){
    // Turn over the ribbing between the straps. The high angle of
    // the window looks directly inside the open cardigan.
    Costume coat(g,ADA,p);
    auto facing=[&](float u,float v){
        float a=mix(coat.edge(1,1)-.01f,tau-coat.edge(1,-1)+.01f,u);
        V back=coat.trunk(a,1,1,1.21f);
        V under=coat.trunk(a,.951f,0,-3.61f);
        V y=coat.chest.y;
        V radial=unit(coat.chest.dir({sinf(a),0,cosf(a)}));
        float w=ss(0,.081f,std::min(u,1-u));
        V inner=back-radial*(3+6.36f*w)+y*(1.46f+.54f*w);
        V fold=mix(under,back,.563f)-radial*(4.83f+6.77f*w);
        return spline(std::array<V,4>{back,inner,fold,under},v);
    };
    g.patch(96,16,[&](float u,float v){
        float light=.979f-.358f*ss(.086f,.636f,v);
        return Vertex(facing(u,v),coat.outer.tint(light),Q{u*255,v*44,1,0});
    });
    g.tube(116,9,[&](float t){
        return four(facing(t,.085f),1.76f+.35f*sinf(t*pi));
    },coat.outer.tint(.932f));
    Scope at(g,p.bone[CHEST]);
    V bag={p.lagX*.825f,-50+p.lagY*.73f,-126};
    Satchel canvas(g);
    for(float s:{-1.f,1.f}){
        auto strap=Satchel::path(bag,s);
        auto section=[&](float u,float across,float under){
            float k=mix(37.f,63.f,u),t=k/63;
            Q c=spline(strap,t);
            V run=unit(spline(strap,std::min(1.f,t+.002f)).xyz-
                       spline(strap,t-.002f).xyz);
            V up=unit(cross(X,run)),out=unit(cross(run,up))*s;
            // Thicknesses measured along the strap normal at the
            // collarbone, the crest of the sleeve and the back seam.
            float outside=profile((const P[]){{37,3},{40,6},{42,10},{45,17},
                          {49,19.6f},{53,18.9f},{58,16.5f},{61,20},{63,19}},k);
            float centre=profile((const P[]){{37,0},{40,0},{42,3.5f},{45,9.92f},
                          {49,11.66f},{53,11.12f},{58,10.41f},{61,11.8f},{63,12.4f}},k);
            float thick=std::max(2.36f,centre+(outside-centre)*across*1.113f);
            float edge=ss(37,42,k)*ss(63,61,k);
            float depth=1.71f+(3.89f+thick)*edge*under;
            return c.xyz+out*(c.w*across*(.89f+.103f*edge))-up*depth;
        };
        g.patch(24,56,[&](float v,float u){
            float a=v*tau*s;
            float x=cosf(a),y=sinf(a);
            x=copysignf(powf(fabsf(x),.47f),x);
            y=copysignf(powf(fabsf(y),.615f),y);
            V point=section(u,x,.5f+.5f*y);
            float welt=.71f+.164f*ss(.86f,.97f,x)-.193f*y;
            return Vertex(point,canvas.piping.tint(welt),Q{v*109,u*219,0,0});
        },true);
        for(float j:{-.965f,.975f}){
            g.tube(49,7,[&](float t){
                float u=mix(.071f,.971f,t);
                return four(section(u,j,.329f),1.23f*ss(0,.057f,t)*ss(1,.947f,t)+.012f);
            },canvas.canvas.tint(.881f));
        }
    }
}
} // namespace jf::curtain
