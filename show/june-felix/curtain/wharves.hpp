#pragma once
#include "exchange.hpp"

namespace jf::curtain {
// The old working shore, upstream of the passenger terminal. Local
// positions at the edge of each wharf are in metres above the paving.
struct Wharves : Exchange {
    using Exchange::Exchange;
    Paint lead{0x50677b,STEEL},straw{0xedb354,STEEL},red{0xb24422,STEEL},
          brickwork{0x993f2c,BLOCK},wall{0xcc9068,BLOCK},tar{0x424252,MATTE},
          coal{0x1e2533,MATTE},recess{0x292331,MATTE},paint{0x3a6560,MATTE};

    // A dock crane stood on a travelling portal. The lattice and two
    // sides of the hinged jib taper into the pulley block together.
    void derrick(V center,float swing,float pitch,Paint colour){
        Scope quaySide(g,Frame{center});
        for(float side:{-1.f,1.f}){
            box({0,.084f,3.367f*side},{13,.159f,.289f},0,lead);
            for(float end:{-1.f,1.f}){
                V bottom={end*3.76f,.51f,side*3.367f};
                V top={end*1.7f,6.92f,side*1.6f};
                box(bottom,{2.44f,.728f,1.107f},0,basalt);
                for(float d:{-1.f,1.f})stud(bottom+V{d*.78f,-.123f,.557f},.397f,.113f,alloy,8);
                g.rod(bottom,top,.623f,colour,6);
                g.rod(bottom*V{1,1,.967f},top*V{1,1,-1},.167f,colour,6);
            }
        }
        box({0,7.07f,0},{5.617f,.974f,6.19f},0,colour);
        cylinder({0,7.429f,0},2.619f,.847f,trim,12,.072f);
        Scope spin(g,Frame{{0,8.096f,0}}.turn(Y,swing));
        box({-1.43f,.11f,0},{10.547f,.777f,6.652f},0,colour);
        box({-4.874f,1.203f,0},{3.34f,1.52f,6.36f},0,slate);
        box({-5.157f,2.482f,0},{2.847f,1.116f,6.14f},0,colour);
        box({-2.191f,2.132f,0},{2.94f,3.277f,4.44f},0,wall);
        box({-2.191f,3.823f,0},{3.291f,.217f,4.826f},0,trim);
        for(float s:{-1.f,1.f}){
            V foot={2.172f,1.357f,1.067f*s},hinge={-1.417f,10.343f,1.619f*s};
            g.rod({2.171f,.347f,1.325f*s},hinge,.227f,colour,5);
            g.rod({-5.652f,2.142f,1.947f*s},hinge,.242f,colour,5);
            g.rod({-.934f,8.412f,1.54f*s},{-2.61f,8.441f,1.652f*s},.128f,trim,5);
            g.rod(hinge,hinge*V{1,1,0},.138f,straw,6);
            g.oval(foot,{.61f,.588f,.517f},slate,10,5);
            g.rod(foot,foot-Y*1.107f,.344f,colour,5);
            // Cab windows, balcony and hand rail.
            V cab={1.243f,1.398f,2.594f*s};
            box(cab,{3.719f,1.882f,1.933f},0,colour);
            box(cab+Y*1.554f,{3.653f,1.359f,1.876f},0,pane);
            box(cab+Y*2.296f,{4.122f,.247f,2.208f},0,ivory);
            for(int j=-2;j<=2;++j)
                box(cab+V{.866f*j,1.477f,.929f*s},{.121f,1.469f,.131f},0,cream);
            for(int i=0;i<5;i++)box({-6.416f+i*1.271f,.966f,3.268f*s},{.087f,1.21f,.078f},0,wire);
            box({-3.823f,1.538f,3.269f*s},{5.357f,.104f,.103f},0,wire);
        }
        V pivot={2.167f,1.338f,0},dir={cosf(pitch),sinf(pitch),0};
        V tip=pivot+dir*24.522f;
        V bottom=tip-Y*(tip.y+2.19f);
        for(float s:{-1.f,1.f}){
            V normal=cross(Z,dir);
            auto rail=[&](int i,float side){
                float u=i/14.f;
                float width=.32f+1.002f*(1-u*u);
                return mix(pivot,tip,u)+width*(.813f*s*Z+side*.691f*normal);
            };
            g.rod(V{-1.417f,10.343f,1.619f*s},rail(13,1),.067f,wire,5);
            g.rod(V{-.18f,3.081f,.867f*s},rail(9,1),.061f,wire,5);
            for(int i=0;i<14;++i){
                float side=i%2?-1:1;
                for(float k:{-1.f,1.f})g.rod(rail(i,k),rail(i+1,k),.097f,colour,5);
                g.rod(rail(i,side),rail(i+1,-side),.074f,colour,4);
                g.rod(rail(i,side),rail(i,-side),.057f,trim,4);
                g.rod(rail(i,1),rail(i,1)*V{1,1,0},.051f,colour,4);
            }
            g.rod(tip+Z*.231f*s,bottom+Z*.201f*s,.051f,coal,4);
        }
        g.oval(tip,{.477f,.531f,.596f},straw,8,5);
        g.oval(tip+Y*.553f,vec(.173f),lamp,7,5);
        box(bottom,{.811f,1.04f,.53f},.106f,straw);
        g.curve({four(bottom-Y*.469f,.167f),four(bottom+V{-.06f,-1.36f,0},.147f),
                 four(bottom+V{.469f,-1.661f,0},.126f),four(bottom+V{.656f,-.911f,0},.055f)},coal,8,5);
        g.oval({-1.41f,10.4f,0},vec(.216f),lamp,7,4);
    }
    // Adjacent loading bays with glazed roof lights.
    void shed(V place,int n,float angle,float high,Paint dye,Dice& r){
        Scope at(g,Frame{place}.turn(Y,angle));
        float bay=9.78f,span=bay*n;
        box({0,high*.5f,0},{span,high,22.6f},0,dye);
        for(int j=0;j<n;++j){
            Scope unit(g,Frame{{(j+.5f-.5f*n)*bay,high,0}});
            g.patch(2,1,[&](float u,float v){
                return Vertex(V{(u-.5f)*bay,v*(u==.5f?3.836f:0),11.31f},dye,{},Z);
            });
            for(float side:{-1.f,1.f}){
                Scope peak(g,Frame{{side*bay*.25f,1.932f,0}}.turn(Z,-side*.661f));
                box({},{6.672f,.254f,23.97f},0,lead);
                box({0,-.147f,11.623f},{6.688f,.249f,.391f},0,ivory);
                if(side>0)box({0,.198f,0},{4.49f,.263f,17.86f},0,pane);
                for(int k=-4;k<=4;k++)box({0,.313f,2.149f*k},{5.927f,.124f,.112f},0,trim);
            }
            box({0,3.97f,0},{.466f,.398f,23.766f},0,jade);
            box({0,-.134f,11.469f},{bay,.367f,.51f},0,buff);
            box({-bay*.5f,-high*.5f,11.407f},{.64f,high,.689f},0,dye.tint(.77f));
            box({0,1.328f,11.41f},{3.121f,1.626f,.186f},0,r()<.41f?warm:pane);
            box({0,-high+3.16f,11.411f},{6.22f,6.3f,.312f},0,trim);
            bool open=(r()>.46f);
            box({0,-high+2.481f,11.621f},{5.83f,4.81f,.143f},0,open?recess:paint);
            for(float k:{-1.f,1.f}){
                float x=k*2.532f;
                g.rod({x,8.32f-high,11.591f},{x,6.506f-high,14.463f},.053f,wire,5);
                g.oval({x,5.923f-high,11.745f},vec(.194f),lamp,6,4);
            }
            box({0,6.319f-high,13.093f},{7.66f,.288f,3.714f},0,frame);
            for(int row=0;row<int((high-6.71f)/3.12f);++row){
                float y=-1.662f-row*3.12f;
                for(int i=-1;i<=1;i++){
                    V p={2.697f*i,y,11.441f};
                    box(p,{2.199f,2.039f,.283f},0,trim);
                    box(p+Z*.176f,{1.857f,1.751f,.111f},0,r()<.441f?warm:pane);
                    box(p+Z*.21f,{.109f,1.818f,.146f},0,frame);
                    box(p+Z*.211f,{1.956f,.159f,.143f},0,wire);
                }
            }
        }
        // Side corridor and a brick chimney with banded shoulders.
        for(float side:{-1.f,1.f}){
            Scope sideWall(g,Frame{{side*span*.5f,0,0}}.turn(Y,side*pi*.5f));
            box({0,high-.117f,0},{23.771f,.383f,.97f},0,ivory);
            for(int i=-3;i<=3;i++){
                float x=3.214f*i;
                box({x,high*.5f,.026f},{.463f,high,.597f},0,dye.tint(.864f));
                if(i==3)continue;
                box({x+1.63f,high-2.527f,.061f},{2.162f,2.117f,.172f},0,r()>.376f?pane:warm);
                box({x+1.63f,high-2.514f,.186f},{.083f,2.112f,.124f},0,wire);
                box({x+1.63f,high-3.566f,.212f},{2.494f,.234f,.452f},0,cream);
            }
        }
        float h=high*r.range(1.887f,2.967f);
        V stack={-span*.47f,0,-7.157f};
        spin(stack,{{1.964f,0},{1.296f,.864f*h},{1.219f,h-.39f},{1.563f,h},
             {1.563f,h+.342f},{.993f,h+.348f},{.97f,h-1.87f}},brickwork,12);
        for(float k:{.77f,.861f,.926f})
            band(stack+Y*(h*k),mix(1.981f,1.243f,k),.116f,trim,12,4);
    }
    void freight(V center,int n,Dice& r){
        for(int i=0;i<n;++i){
            int layers=int(r.range(1.04f,3.6f));
            for(int k=0;k<layers;++k){
                static constexpr unsigned colours[]={0x396365,0x933924,0x1c4559,0xd8af5e,0x76282d};
                Paint can(colours[int(r()*5)%5],STEEL);
                V p=center+V{i*6.66f+r.sym()*.092f,k*2.379f+1.201f,r.sym()*.08f};
                box(p,{6.14f,2.367f,2.47f},0,can);
                for(float d:{-1.f,1.f})
                    box(p+X*d*3.038f,{.13f,2.394f,2.517f},0,can.tint(.782f));
                for(int j=-6;j<=6;++j)
                    box(p+Z*1.224f+X*.44f*j,{.102f,2.031f,.147f},0,can.tint(.796f));
            }
        }
    }
    static constexpr float wallZ=-392.46f;
    static constexpr float basin=-288,beam=96,depth=57,spacing=3.65f;
    static float piling(int i){return 1.981f+spacing*i;}
    void pier(float x,float w,float d){
        Scope place(g,Frame{{x,quay,wallZ+d*.5f}});
        platform(0,0,w,d);
        for(int i=0;i<int(w/spacing);++i){
            V p={-.5f*w+piling(i),0,d*.5f+.115f};
            box(p-Y*1.263f,{.519f,3.762f,.559f},0,walnut);
            box(p+Y*.427f,{.571f,.177f,.61f},0,cream);
            if(i%3==1)g.rod(p-Y*.287f,p-Y*1.609f,.482f,tar,7);
        }
    }
    void upstream(){
        Dice r{668521};
        pier(basin,beam,depth);
        shed({-296,quay,-376},4,-.008f,14.29f,brickwork,r);
        freight({-300,quay,-353.73f},4,r);
        freight({-269,quay,-364.21f},2,r);
        freight({-262,quay,-387.25f},3,r);
        derrick({-315,quay,-344},-2.137f,.698f,red);
        derrick({-253,quay,-344},-.112f,.773f,straw);
        pier(-395,51,44);
        shed({-395,quay,-374},3,.088f,10.782f,wall,r);
        freight({-391,quay,-356.3f},3,r);
        derrick({-410,quay,-355},-1.992f,.329f,straw);
        pier(-501,78,31);
        shed({-503,quay,-377},6,.004f,15.227f,masonry,r);
        derrick({-451,quay,-396},-1.834f,1.127f,lead);
    }
};
} // namespace jf::curtain
